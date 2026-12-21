using System.Collections.Concurrent;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using UserProfileService.Models;

var builder = WebApplication.CreateBuilder(args);

// Enable CORS for all origins (Bearer-header API; credentials are not enabled)
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod();
    });
});
builder.Services.AddHttpClient();

var app = builder.Build();
app.UseCors();

var httpClientFactory = app.Services.GetRequiredService<IHttpClientFactory>();
const int MaxJsonBodyBytes = 65_536;
var emailRegex = new Regex(@"^[^\s@]+@[^\s@]+\.[^\s@]+$", RegexOptions.Compiled);

const string SwaggerCssSri = "sha384-rcbEi6xgdPk0iWkAQzT2F3FeBJXdG+ydrawGlfHAFIZG7wU6aKbQaRewysYpmrlW";
const string SwaggerBundleSri = "sha384-NXtFPpN61oWCuN4D42K6Zd5Rt2+uxeIT36R7kpXBuY9tLnZorzrJ4ykpqwJfgjpZ";
const string JsYamlSri = "sha384-+pxiN6T7yvpryuJmE1gM9PX7yQit15auDb+ZwwvJOd/4be2Cie5/IuVXgQb/S9du";

ConcurrentDictionary<string, UserProfileRecord> InitialiseProfiles() =>
    new(new Dictionary<string, UserProfileRecord>
    {
        ["usr_alice_123"] = new()
        {
            UserId = "usr_alice_123",
            Name = "Alice Smith",
            Email = "alice@example.com",
            AvatarUrl = "https://avatars.example.com/alice.png",
            PhoneNumber = "+44 20 7946 0912",
            Preferences = new() { Locale = "en-GB", Theme = "dark", EmailNotifications = true },
            CreatedAt = "2026-01-15T09:00:00Z",
            UpdatedAt = "2026-08-18T10:00:00Z"
        },
        ["usr_bob_456"] = new()
        {
            UserId = "usr_bob_456",
            Name = "Bob Jones",
            Email = "bob@example.com",
            AvatarUrl = "https://avatars.example.com/bob.png",
            Preferences = new() { Locale = "en-GB", Theme = "light", EmailNotifications = true },
            CreatedAt = "2026-02-10T11:00:00Z",
            UpdatedAt = "2026-08-18T10:00:00Z"
        }
    });

var profiles = InitialiseProfiles();

var authnUrl = Environment.GetEnvironmentVariable("AUTHN_URL") ?? "http://localhost:3001";
// Python AuthZ listens on IPv4 only; 127.0.0.1 avoids a slow IPv6 attempt on "localhost".
var authzUrl = Environment.GetEnvironmentVariable("AUTHZ_URL") ?? "http://127.0.0.1:3002";
var internalControlToken = Environment.GetEnvironmentVariable("INTERNAL_CONTROL_TOKEN");

bool IsValidInternalToken(HttpContext context)
{
    if (string.IsNullOrEmpty(internalControlToken))
    {
        return false;
    }
    var provided = context.Request.Headers["X-Internal-Test-Token"].ToString();
    if (string.IsNullOrEmpty(provided))
    {
        return false;
    }
    var expectedBytes = Encoding.UTF8.GetBytes(internalControlToken);
    var providedBytes = Encoding.UTF8.GetBytes(provided);
    return expectedBytes.Length == providedBytes.Length
        && CryptographicOperations.FixedTimeEquals(expectedBytes, providedBytes);
}

string? ResolveUserInfoSpecPath()
{
    var envPath = Environment.GetEnvironmentVariable("USERINFO_SPEC_PATH");
    if (!string.IsNullOrWhiteSpace(envPath) && File.Exists(envPath))
    {
        return envPath;
    }

    var roots = new[] { Directory.GetCurrentDirectory(), AppContext.BaseDirectory };
    foreach (var root in roots)
    {
        var dir = new DirectoryInfo(root);
        while (dir is not null)
        {
            var candidate = Path.Combine(dir.FullName, "specs", "userinfo-api_v1.yaml");
            if (File.Exists(candidate))
            {
                return candidate;
            }
            dir = dir.Parent;
        }
    }

    return null;
}

// Parses the request JSON body with a 64 KB cap and returns both the strongly typed DTO
// and the ordered top-level field names sent, or an error IResult matching the contract.
async Task<(UpdateProfileRequest? Body, string[] SentFields, IResult? Error)> TryReadProfileBodyAsync(HttpContext context)
{
    using var buffer = new MemoryStream();
    var chunk = new byte[4096];
    int bytesRead;
    while ((bytesRead = await context.Request.Body.ReadAsync(chunk)) > 0)
    {
        if (buffer.Length + bytesRead > MaxJsonBodyBytes)
        {
            return (null, [], Results.Json(
                new ErrorResponse { Code = "PAYLOAD_TOO_LARGE", Message = $"Request body exceeds the {MaxJsonBodyBytes} byte limit" },
                statusCode: 413));
        }
        buffer.Write(chunk, 0, bytesRead);
    }

    var rawJson = Encoding.UTF8.GetString(buffer.ToArray()).Trim();
    if (string.IsNullOrEmpty(rawJson))
    {
        return (new UpdateProfileRequest(), [], null);
    }

    try
    {
        using var document = JsonDocument.Parse(rawJson);
        if (document.RootElement.ValueKind != JsonValueKind.Object)
        {
            return (null, [], Results.Json(
                new ValidationErrorResponse
                {
                    Details = [new ValidationErrorDetail { Field = "body", Message = "The request body must be a JSON object" }]
                },
                statusCode: 400));
        }

        var sentFields = document.RootElement.EnumerateObject().Select(property => property.Name).ToArray();
        var dto = JsonSerializer.Deserialize<UpdateProfileRequest>(rawJson);
        if (dto is null)
        {
            return (null, [], Results.Json(
                new ValidationErrorResponse
                {
                    Details = [new ValidationErrorDetail { Field = "body", Message = "The request body must be valid JSON" }]
                },
                statusCode: 400));
        }
        return (dto, sentFields, null);
    }
    catch (JsonException)
    {
        return (null, [], Results.Json(
            new ValidationErrorResponse
            {
                Details = [new ValidationErrorDetail { Field = "body", Message = "The request body must be valid JSON" }]
            },
            statusCode: 400));
    }
}

// The User Profile API trusts no header by itself. Every request needs a bearer token that
// AuthN verifies; every write (action not null) also needs a PERMITTED decision from AuthZ
// for the caller on the target profile. Returns null when the request may proceed.
async Task<IResult?> GuardAsync(HttpContext context, string profileUserId, string? action)
{
    var header = context.Request.Headers["Authorization"].ToString();
    var token = header.StartsWith("Bearer ", StringComparison.Ordinal) ? header["Bearer ".Length..].Trim() : string.Empty;
    if (string.IsNullOrEmpty(token))
    {
        return Results.Json(
            new ErrorResponse { Code = "UNAUTHENTICATED", Message = "Authentication token is required to access user profile" },
            statusCode: 401
        );
    }

    var client = httpClientFactory.CreateClient();
    client.Timeout = TimeSpan.FromSeconds(5);

    try
    {
        var verifyBody = new StringContent(JsonSerializer.Serialize(new { token }), Encoding.UTF8, "application/json");
        using var verified = await client.PostAsync($"{authnUrl}/auth/verify", verifyBody);
        if ((int)verified.StatusCode != 200)
        {
            return Results.Json(new ErrorResponse { Code = "INVALID_TOKEN", Message = "Invalid, expired or revoked token" }, statusCode: 401);
        }
    }
    catch (Exception)
    {
        return Results.Json(new ErrorResponse { Code = "AUTHN_UNAVAILABLE", Message = "The AuthN service could not be reached" }, statusCode: 503);
    }

    if (action is null)
    {
        return null;
    }

    try
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, $"{authzUrl}/authz/check-permission")
        {
            Content = new StringContent(
                JsonSerializer.Serialize(new { action, resource = "UserProfile", resource_owner_id = profileUserId }),
                Encoding.UTF8,
                "application/json")
        };
        request.Headers.TryAddWithoutValidation("Authorization", $"Bearer {token}");
        using var decision = await client.SendAsync(request);
        var text = await decision.Content.ReadAsStringAsync();
        string? outcome = null;
        string? reason = null;
        try
        {
            using var document = JsonDocument.Parse(text);
            if (document.RootElement.TryGetProperty("decision", out var d)) outcome = d.GetString();
            if (document.RootElement.TryGetProperty("reason", out var r)) reason = r.GetString();
        }
        catch (JsonException)
        {
            // Treated below as an unexpected AuthZ answer.
        }

        var status = (int)decision.StatusCode;
        if (status == 200 && outcome == "PERMITTED")
        {
            return null;
        }
        if (status == 403)
        {
            return Results.Json(
                new ErrorResponse { Code = "FORBIDDEN", Message = reason ?? $"AuthZ denied {action} on profile {profileUserId}" },
                statusCode: 403
            );
        }
        if (status == 401)
        {
            return Results.Json(new ErrorResponse { Code = "INVALID_TOKEN", Message = "AuthZ rejected the bearer token" }, statusCode: 401);
        }
        return Results.Json(new ErrorResponse { Code = "AUTHZ_UNAVAILABLE", Message = $"AuthZ answered {status}" }, statusCode: 503);
    }
    catch (Exception)
    {
        return Results.Json(new ErrorResponse { Code = "AUTHZ_UNAVAILABLE", Message = "The AuthZ service could not be reached" }, statusCode: 503);
    }
}

// Helper to emit events to the centralised event bridge on AuthN
async Task EmitEventAsync(string channel, string name, object payload)
{
    try
    {
        var client = httpClientFactory.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(2);
        var envelope = new { channel, name, payload };
        using var request = new HttpRequestMessage(HttpMethod.Post, $"{authnUrl}/events")
        {
            Content = new StringContent(JsonSerializer.Serialize(envelope), Encoding.UTF8, "application/json")
        };
        if (!string.IsNullOrEmpty(internalControlToken))
        {
            request.Headers.TryAddWithoutValidation("X-Internal-Test-Token", internalControlToken);
        }
        using var response = await client.SendAsync(request);
        if (!response.IsSuccessStatusCode)
        {
            await Console.Error.WriteLineAsync(
                $"[userprofile-dotnet] Event bridge rejected {name} on {channel} with HTTP {(int)response.StatusCode}");
        }
    }
    catch (Exception ex)
    {
        await Console.Error.WriteLineAsync(
            $"[userprofile-dotnet] Failed to emit event {name} on {channel}: {ex.Message}");
    }
}

// 1. Swagger UI documentation endpoint at /docs
app.MapGet("/docs", () =>
{
    var specPath = ResolveUserInfoSpecPath();
    if (specPath is null)
    {
        return Results.Json(
            new ErrorResponse
            {
                Code = "SPEC_NOT_FOUND",
                Message = "OpenAPI specification specs/userinfo-api_v1.yaml could not be found"
            },
            statusCode: 500
        );
    }

    var specContent = File.ReadAllText(specPath);
    var jsonSpec = JsonSerializer.Serialize(specContent).Replace("<", "\\u003c");
    var safeTitle = WebUtility.HtmlEncode("User Profile API — C# ASP.NET Core Reference Implementation");

    var html = $$"""
    <!DOCTYPE html>
    <html lang="en-GB">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>{{safeTitle}}</title>
      <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui.css" integrity="{{SwaggerCssSri}}" crossorigin="anonymous" />
      <style>body { margin: 0; background: #fafafa; } .topbar { display: none; }</style>
    </head>
    <body>
      <div id="swagger-ui"></div>
      <script src="https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui-bundle.js" integrity="{{SwaggerBundleSri}}" crossorigin="anonymous"></script>
      <script src="https://unpkg.com/js-yaml@4.1.0/dist/js-yaml.min.js" integrity="{{JsYamlSri}}" crossorigin="anonymous"></script>
      <script>
        window.onload = function() {
          const rawSpec = {{jsonSpec}};
          const parsedSpec = jsyaml.load(rawSpec);
          window.ui = SwaggerUIBundle({
            spec: parsedSpec,
            dom_id: '#swagger-ui',
            deepLinking: true,
            presets: [SwaggerUIBundle.presets.apis, SwaggerUIBundle.SwaggerUIStandalonePreset],
            layout: "BaseLayout"
          });
        };
      </script>
    </body>
    </html>
    """;

    return Results.Content(html, "text/html; charset=utf-8");
});

// 2. GET /profiles/{userId}
app.MapGet("/profiles/{userId}", async (string userId, HttpContext context) =>
{
    var refusal = await GuardAsync(context, userId, null);
    if (refusal is not null)
    {
        return refusal;
    }

    if (!profiles.TryGetValue(userId, out var profile))
    {
        return Results.Json(
            new ErrorResponse { Code = "PROFILE_NOT_FOUND", Message = $"The requested profile for user ID {userId} could not be found" },
            statusCode: 404
        );
    }

    return Results.Ok(profile);
});

// 3. PUT /profiles/{userId}
app.MapPut("/profiles/{userId}", async (string userId, HttpContext context) =>
{
    var refusal = await GuardAsync(context, userId, "UPDATE");
    if (refusal is not null)
    {
        return refusal;
    }

    var (body, sentFields, parseError) = await TryReadProfileBodyAsync(context);
    if (parseError is not null || body is null)
    {
        return parseError!;
    }

    if (string.IsNullOrWhiteSpace(body.Name))
    {
        return Results.Json(
            new ValidationErrorResponse
            {
                Details = [new ValidationErrorDetail { Field = "name", Message = "Name is required" }]
            },
            statusCode: 400
        );
    }

    if (string.IsNullOrWhiteSpace(body.Email))
    {
        return Results.Json(
            new ValidationErrorResponse
            {
                Details = [new ValidationErrorDetail { Field = "email", Message = "Email is required" }]
            },
            statusCode: 400
        );
    }

    if (!emailRegex.IsMatch(body.Email.Trim()))
    {
        return Results.Json(
            new ValidationErrorResponse
            {
                Details = [new ValidationErrorDetail { Field = "email", Message = "Value is not a valid email address" }]
            },
            statusCode: 400
        );
    }

    if (!profiles.TryGetValue(userId, out var existing))
    {
        return Results.Json(
            new ErrorResponse { Code = "PROFILE_NOT_FOUND", Message = $"The requested profile for user ID {userId} could not be found" },
            statusCode: 404
        );
    }

    var updated = new UserProfileRecord
    {
        UserId = userId,
        Name = body.Name,
        Email = body.Email,
        AvatarUrl = body.AvatarUrl ?? existing.AvatarUrl,
        PhoneNumber = body.PhoneNumber ?? existing.PhoneNumber,
        Preferences = new()
        {
            Locale = body.Preferences?.Locale ?? existing.Preferences.Locale,
            Theme = body.Preferences?.Theme ?? existing.Preferences.Theme,
            EmailNotifications = body.Preferences?.EmailNotifications ?? existing.Preferences.EmailNotifications
        },
        CreatedAt = existing.CreatedAt,
        UpdatedAt = DateTime.UtcNow.ToString("o")
    };

    profiles[userId] = updated;

    await EmitEventAsync("userinfo.events", "ProfileUpdated", new
    {
        event_id = $"evt_prof_{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}",
        user_id = userId,
        updated_fields = sentFields,
        timestamp = updated.UpdatedAt
    });

    return Results.Ok(updated);
});

// 4. PATCH /profiles/{userId}
app.MapPatch("/profiles/{userId}", async (string userId, HttpContext context) =>
{
    var refusal = await GuardAsync(context, userId, "UPDATE");
    if (refusal is not null)
    {
        return refusal;
    }

    var (body, sentFields, parseError) = await TryReadProfileBodyAsync(context);
    if (parseError is not null || body is null)
    {
        return parseError!;
    }

    if (body.Email is not null && !emailRegex.IsMatch(body.Email.Trim()))
    {
        return Results.Json(
            new ValidationErrorResponse
            {
                Details = [new ValidationErrorDetail { Field = "email", Message = "Value is not a valid email address" }]
            },
            statusCode: 400
        );
    }

    if (!profiles.TryGetValue(userId, out var existing))
    {
        return Results.Json(
            new ErrorResponse { Code = "PROFILE_NOT_FOUND", Message = $"Profile {userId} not found" },
            statusCode: 404
        );
    }

    var patched = new UserProfileRecord
    {
        UserId = userId,
        Name = body.Name ?? existing.Name,
        Email = body.Email ?? existing.Email,
        AvatarUrl = body.AvatarUrl ?? existing.AvatarUrl,
        PhoneNumber = body.PhoneNumber ?? existing.PhoneNumber,
        Preferences = new()
        {
            Locale = body.Preferences?.Locale ?? existing.Preferences.Locale,
            Theme = body.Preferences?.Theme ?? existing.Preferences.Theme,
            EmailNotifications = body.Preferences?.EmailNotifications ?? existing.Preferences.EmailNotifications
        },
        CreatedAt = existing.CreatedAt,
        UpdatedAt = DateTime.UtcNow.ToString("o")
    };

    profiles[userId] = patched;

    await EmitEventAsync("userinfo.events", "ProfileUpdated", new
    {
        event_id = $"evt_prof_{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}",
        user_id = userId,
        updated_fields = sentFields,
        timestamp = patched.UpdatedAt
    });

    return Results.Ok(patched);
});

// 5. DELETE /profiles/{userId}
app.MapDelete("/profiles/{userId}", async (string userId, HttpContext context) =>
{
    var refusal = await GuardAsync(context, userId, "DELETE");
    if (refusal is not null)
    {
        return refusal;
    }

    if (!profiles.TryRemove(userId, out _))
    {
        return Results.Json(
            new ErrorResponse { Code = "PROFILE_NOT_FOUND", Message = $"Profile {userId} not found" },
            statusCode: 404
        );
    }

    await EmitEventAsync("userinfo.events", "ProfileDeleted", new
    {
        event_id = $"evt_prof_{DateTimeOffset.UtcNow.ToUnixTimeMilliseconds()}",
        user_id = userId,
        timestamp = DateTime.UtcNow.ToString("o")
    });

    return Results.NoContent();
});

// 6. POST /internal/reset (guarded fail-closed by X-Internal-Test-Token)
app.MapPost("/internal/reset", (HttpContext context) =>
{
    if (!IsValidInternalToken(context))
    {
        return Results.Json(
            new ErrorResponse { Code = "FORBIDDEN", Message = "Valid X-Internal-Test-Token header is required" },
            statusCode: 403
        );
    }
    profiles = InitialiseProfiles();
    return Results.Ok(new { status = "reset", service = "userprofile-dotnet" });
});

app.Run();
