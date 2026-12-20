using BankingPlatform.API.Controllers;
using BankingPlatform.API.Controllers.Member;
using FluentValidation;
using FluentValidation.AspNetCore;
using BankingPlatform.API.Mappers.Voucher;
using BankingPlatform.API.Service;
using BankingPlatform.API.Service.AccountMasters;
using BankingPlatform.API.Service.Caste;
using BankingPlatform.API.Service.Masters;
using BankingPlatform.API.Service.InterestSlabs.FD;
using BankingPlatform.API.Service.InterestSlabs.Loan;
using BankingPlatform.API.Service.InterestSlabs.RD;
using BankingPlatform.API.Service.InterestSlabs.Saving;
using BankingPlatform.API.Service.ProductMasters.FD;
using BankingPlatform.API.Service.ProductMasters.Loan;
using BankingPlatform.API.Service.ProductMasters.RD;
using BankingPlatform.API.Service.NPA;
using BankingPlatform.API.Service.ProductMasters.Savings;
using BankingPlatform.API.Service.Slabs.FD;
using BankingPlatform.API.Service.Vouchers;
using BankingPlatform.API.Service.Vouchers.Loan;
using BankingPlatform.API.Service.Vouchers.RD;
using BankingPlatform.API.Service.Vouchers.Saving;
using BankingPlatform.API.Services;
using BankingPlatform.Common.Common.CommonClasses;
using BankingPlatform.Infrastructure.Models;
using BankingPlatform.Infrastructure.Settings;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using System.Text;
using System.Text.Json;
using System.Threading.RateLimiting;
AppContext.SetSwitch("Npgsql.EnableLegacyTimestampBehavior", true);
var builder = WebApplication.CreateBuilder(args);

// Add services to the container.
builder.Services.AddHttpClient();
builder.Services.AddScoped<BankingPlatform.API.Service.Notifications.ITelegramService, BankingPlatform.API.Service.Notifications.TelegramService>();
builder.Services.AddSingleton<BankingPlatform.API.Service.AutoDebit.AutoDebitService>();
builder.Services.AddHostedService<BankingPlatform.API.Service.AutoDebit.AutoDebitBackgroundService>();
builder.Services.AddTransient<BankingPlatform.API.Common.Idempotency.IdempotencyFilter>();
builder.Services.AddTransient<BankingPlatform.API.Common.BranchIdValidationFilter>();
builder.Services.AddControllers(options =>
{
    options.Filters.AddService<BankingPlatform.API.Common.Idempotency.IdempotencyFilter>();
    options.Filters.AddService<BankingPlatform.API.Common.BranchIdValidationFilter>();
});
builder.Services.AddFluentValidationAutoValidation();
builder.Services.AddValidatorsFromAssemblyContaining<BankingPlatform.API.Validators.UserLoginDtoValidator>();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddLogging();
builder.Services.AddMemoryCache();
builder.Services.AddScoped<GeneralAccountMasterService>();
builder.Services.AddScoped<CasteService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Salary.EmployeeDesignationService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Salary.EmployeeMasterService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Salary.SalaryComponentService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Salary.SalaryCreationService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Salary.EmployeeAttendanceService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Salary.BonusReportService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Salary.EmpGradeService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Salary.PayrollSettingsService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Salary.PayrollPTSlabService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Salary.SalaryReportsService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Agent.AgentLevelService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Agent.AgentMasterService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Agent.AccountAgentService>();
builder.Services.AddScoped<MasterUsageCheckerService>();
builder.Services.AddSingleton<BankingPlatform.API.Service.Migration.MigrationJobStore>();
builder.Services.AddSingleton<BankingPlatform.API.Service.Migration.BackupUploadStore>();
builder.Services.AddScoped<BankingPlatform.API.Service.Migration.MigrationService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Migration.BackupMigrationService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Inventory.StockVoucherService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Inventory.StockReportService>();
builder.Services.AddScoped<BankingPlatform.API.Service.VoucherPrint.VoucherPrintService>();
builder.Services.AddScoped<BankingPlatform.API.Service.FDBond.FDBondService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Receipt.ReceiptService>();
builder.Services.AddScoped<ImageService>();
builder.Services.AddScoped<FDProductService>();
builder.Services.AddScoped<SavingsProductService>();
builder.Services.AddScoped<SavingInterestSlabService>();
builder.Services.AddScoped<SavingAccountService>();
builder.Services.AddScoped<BranchMasterService>();
builder.Services.AddScoped<SavingVoucherService>();
builder.Services.AddScoped<RDKistVoucherService>();
builder.Services.AddScoped<RDMultipleKistVoucherService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Vouchers.Cash.CashPaymentReceiptService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Vouchers.Journal.JournalVoucherService>();
builder.Services.AddScoped<VoucherMapper>();
builder.Services.AddScoped<FDAccountService>();
builder.Services.AddScoped<RDInterestSlabService>();
builder.Services.AddScoped<LoanSlabService>();
builder.Services.AddScoped<LoanAccountService>();
builder.Services.AddScoped<RDProductService>();
builder.Services.AddScoped<LoanProductService>();
builder.Services.AddScoped<LoanAdvancementVoucherService>();
builder.Services.AddScoped<LoanExpenseService>();
builder.Services.AddScoped<VoucherOperationsService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.DayBookService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.CashBookService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.SavingLedgerService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.RDLedgerService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.LoanLedgerService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.FDLedgerService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.BankFDLedgerService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.ShareMoneyLedgerService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.BalanceSheetService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.ProfitLossService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.HeadLedgerService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.GeneralLedgerService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.LoanNPAService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.LoanOverdueReportService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.TrialBalanceService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.JournalBookService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.LoanAdvancementService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.LoanRecoveryService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.FDMaturityService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.LoanDemandService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.RDKistReceiveService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.MemberIntCertService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.LoanIntCertService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.OdReserveService>();
builder.Services.AddScoped<BankingPlatform.API.Service.AuditLog.AuditLogService>();
builder.Services.AddScoped<BankingPlatform.API.Service.AuditLog.IAuditService>(sp =>
    sp.GetRequiredService<BankingPlatform.API.Service.AuditLog.AuditLogService>());
builder.Services.AddScoped<BankingPlatform.Infrastructure.Interfaces.IAuditWriter>(sp =>
    sp.GetRequiredService<BankingPlatform.API.Service.AuditLog.AuditLogService>());
builder.Services.AddScoped<BankingPlatform.API.Service.Vouchers.Loan.LoanRecoveryVoucherService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Vouchers.Loan.LoanInterestPostingService>();
builder.Services.AddScoped<NPAPlanMasterService>();
builder.Services.AddScoped<NPAPlanCategoryService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Loan.ExpenseCategoryService>();
builder.Services.AddScoped<BankingPlatform.API.Service.GST.TaxTypeService>();
builder.Services.AddScoped<BankingPlatform.API.Service.GST.TaxGroupService>();
builder.Services.AddScoped<BankingPlatform.API.Service.GST.TaxService>();
builder.Services.AddScoped<BankingPlatform.API.Service.GST.BillBookService>();
builder.Services.AddScoped<BankingPlatform.API.Service.GST.GSTSettingService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Services.ServiceMasterService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Services.AccServiceDetailService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.NpaLedgerService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.MemberReportService>();
builder.Services.AddScoped<BankingPlatform.API.Service.AccountMasters.SavingInterestPostingService>();
builder.Services.AddScoped<BankingPlatform.API.Service.AccountMasters.FDInterestPostingService>();
builder.Services.AddScoped<BankingPlatform.API.Service.AccountMasters.RDInterestPostingService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.MemberAccountsService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.FDOpeningService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.RDMaturityService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Reports.RDFinancialReportService>();
// Agent module services
builder.Services.AddScoped<BankingPlatform.API.Service.Agent.AgentAuthService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Agent.AgentLoginManagementService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Agent.AgentMobileService>();
builder.Services.AddScoped<BankingPlatform.API.Service.Agent.AgentReceiptPostingService>();
// Configure DbContext with PostgreSQL
var connectionString = builder.Configuration.GetConnectionString("BankingDatabase")
    ?? throw new InvalidOperationException("Connection string 'BankingDatabase' is missing.");
builder.Services.AddDbContext<BankingDbContext>(options =>
    options.UseNpgsql(connectionString));

// Separate audit database — falls back to the main banking DB if not configured (dev mode)
var auditConnectionString = builder.Configuration.GetConnectionString("AuditDatabase");
builder.Services.AddDbContext<BankingPlatform.Infrastructure.DbContexts.AuditDbContext>(options =>
    options.UseNpgsql(string.IsNullOrWhiteSpace(auditConnectionString) ? connectionString : auditConnectionString));

// Configure strongly-typed JwtSettings and validate
var jwtSettings = builder.Configuration.GetSection("JwtSettings").Get<JwtSettings>()
    ?? throw new InvalidOperationException("JwtSettings configuration is missing.");
if (string.IsNullOrEmpty(jwtSettings.SecretKey) || string.IsNullOrEmpty(jwtSettings.Issuer) || string.IsNullOrEmpty(jwtSettings.Audience))
{
    throw new InvalidOperationException("JWT settings (SecretKey, Issuer, or Audience) are missing or invalid.");
}
builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection("JwtSettings"));
// Agent JWT settings (separate scheme for mobile app)
builder.Services.Configure<BankingPlatform.Infrastructure.Settings.AgentJwtSettings>(
    builder.Configuration.GetSection("AgentJwtSettings"));
builder.Services.Configure<DocPaths>(builder.Configuration.GetSection("DocPaths"));
builder.Services.Configure<ScriptPath>(builder.Configuration.GetSection("ScriptPath"));
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<JwtTokenService>();
builder.Services.AddScoped<CommonClass>();
builder.Services.AddScoped<CommonFunctions>();
builder.Services.AddScoped<MemberService>();
builder.Services.AddScoped<FDInterestSlabService>();
builder.Services.AddScoped<FDSlabService>();
builder.Services.AddScoped<RDAccountService>();
builder.Services.AddScoped<BankingPlatform.API.Service.InterBranch.OtherBranchAccountService>();
builder.Services.AddScoped<BankingPlatform.API.Service.InterBranch.IBSavingDepositService>();
builder.Services.AddScoped<BankingPlatform.API.Service.InterBranch.IBLoanAdvancementService>();
builder.Services.AddScoped<BankingPlatform.API.Service.InterBranch.IBLoanExpenseService>();
builder.Services.AddScoped<BankingPlatform.API.Service.InterBranch.IBPreMatureService>();
builder.Services.AddScoped<BankingPlatform.API.Service.InterBranch.IBMatureService>();
builder.Services.AddScoped<BankingPlatform.API.Service.InterBranch.IBRDKistService>();
builder.Services.AddScoped<BankingPlatform.API.Service.InterBranch.IBLoanRecoveryService>();
builder.Services.AddScoped<BankingPlatform.API.Service.InterBranch.IBCashService>();
builder.Services.AddScoped<BankingPlatform.API.Service.MemberPortal.MemberPortalService>();

// Configure CORS with dynamic origins
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? new[] { "https://localhost:5173", "http://127.0.0.1:5173", "https://app.sicswave.com", "https://hindusociety.sicswave.com" };
builder.Services.AddCors(options =>
{
    options.AddPolicy("_myAllowSpecificOrigins", policy =>
    {
        policy.WithOrigins(allowedOrigins)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials()
              .WithExposedHeaders("X-Receipt-No");
    });
});

// Configure rate limiting for authentication endpoints
builder.Services.AddRateLimiter(options =>
{
    // Strict limit on auth endpoints (login, refresh) — prevents brute-force
    options.AddFixedWindowLimiter("Auth", opt =>
    {
        opt.PermitLimit = 10;
        opt.Window = TimeSpan.FromMinutes(1);
        opt.QueueProcessingOrder = QueueProcessingOrder.OldestFirst;
        opt.QueueLimit = 0;
    });

    // General API limit per IP — prevents enumeration and DoS
    options.AddFixedWindowLimiter("Api", opt =>
    {
        opt.PermitLimit = 200;
        opt.Window = TimeSpan.FromMinutes(1);
        opt.QueueProcessingOrder = QueueProcessingOrder.OldestFirst;
        opt.QueueLimit = 0;
    });

    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
});



// Configure JWT Authentication with cookie token support
builder.Services.AddAuthentication(options =>
{
    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
})
.AddJwtBearer(options =>
{
    options.RequireHttpsMetadata = !builder.Environment.IsDevelopment();
    options.SaveToken = true;

    byte[] keyBytes;
    try
    {
        keyBytes = Convert.FromBase64String(jwtSettings.SecretKey);
        var logger = builder.Services.BuildServiceProvider().GetRequiredService<ILogger<Program>>();
        logger.LogDebug("JWT validation key decoded successfully. Length: {KeyLength} bytes", keyBytes.Length);
    }
    catch (FormatException ex)
    {
        throw new InvalidOperationException("Invalid base64 secret key in JwtSettings.", ex);
    }
    var key = new SymmetricSecurityKey(keyBytes);

    options.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true,
        ValidateAudience = true,
        ValidateLifetime = true,
        ValidateIssuerSigningKey = true,
        ValidIssuer = jwtSettings.Issuer,
        ValidAudience = jwtSettings.Audience,
        IssuerSigningKey = key,
        ClockSkew = TimeSpan.Zero
    };

    options.Events = new JwtBearerEvents
    {
        OnMessageReceived = context =>
        {
            var logger = context.HttpContext.RequestServices.GetRequiredService<ILogger<Program>>();
            if (context.HttpContext.Response.HasStarted)
            {
                logger.LogWarning("Response has already started in OnMessageReceived");
                return Task.CompletedTask;
            }

            var authHeader = context.Request.Headers["Authorization"].FirstOrDefault();
            if (!string.IsNullOrEmpty(authHeader) && authHeader.StartsWith("Bearer "))
            {
                context.Token = authHeader.Substring("Bearer ".Length).Trim();
                return Task.CompletedTask;
            }

            var cookieToken = context.Request.Cookies["AuthToken"];
            var tempLoginToken = context.Request.Cookies["LoginToken"];

            if (!string.IsNullOrEmpty(cookieToken))
            {
                if (IsValidJwtFormat(cookieToken))
                {
                    context.Token = cookieToken;
                }
                else
                {
                    logger.LogWarning("Invalid JWT format in AuthToken cookie. Length: {Length}, Parts: {PartsCount}",
                        cookieToken.Length, cookieToken.Split('.').Length);

                    if (context.Request.Path.Value?.EndsWith("/api/auth/logout", StringComparison.OrdinalIgnoreCase) == true)
                    {
                        context.NoResult();
                        logger.LogInformation("Bypassing token validation for logout endpoint.");
                    }
                }
            }
            else if (!string.IsNullOrEmpty(tempLoginToken))
            {
                // 🔑 Handle LoginToken
                if (context.Request.Path.Value?.Contains("/api/auth/working-date", StringComparison.OrdinalIgnoreCase) == true)
                {
                    context.Token = tempLoginToken;
                    logger.LogInformation("Using temporary LoginToken for login confirmation.");
                }
                else
                {
                    context.NoResult();
                    logger.LogWarning("LoginToken found but not allowed for this endpoint: {Path}", context.Request.Path);
                }
            }
            else
            {
                logger.LogWarning("No AuthToken or LoginToken found in request.");
                if (
                    context.Request.Path.Value?.EndsWith("/api/auth/login", StringComparison.OrdinalIgnoreCase) == true
                    || context.Request.Path.Value?.EndsWith("/api/auth/working-date", StringComparison.OrdinalIgnoreCase) == true
                    || context.Request.Path.Value?.EndsWith("/api/auth/logout", StringComparison.OrdinalIgnoreCase) == true)
                {
                    context.NoResult();
                    logger.LogInformation("Bypassing token validation for public auth endpoint: {Path}", context.Request.Path);
                }
            }


            return Task.CompletedTask;
        },
        OnAuthenticationFailed = context =>
        {
            var logger = context.HttpContext.RequestServices.GetRequiredService<ILogger<Program>>();
            logger.LogError("JWT Authentication failed: {Message}", context.Exception.Message);

            var token = context.Request.Cookies["AuthToken"];
            if (!string.IsNullOrEmpty(token))
            {
                logger.LogError("Invalid token format. Length: {Length}, Parts: {PartsCount}",
                    token.Length, token.Split('.').Length);
            }

            if (context.Request.Path.Value?.EndsWith("/api/auth/logout", StringComparison.OrdinalIgnoreCase) == true)
            {
                context.NoResult();
                logger.LogInformation("Bypassing authentication failure response for logout endpoint.");
            }

            return Task.CompletedTask;
        },
        OnTokenValidated = context =>
        {
            var logger = context.HttpContext.RequestServices.GetRequiredService<ILogger<Program>>();
            logger.LogInformation("JWT Token validated successfully for user: {User}",
                                  context.Principal?.Identity?.Name ?? "Anonymous");
            return Task.CompletedTask;
        }
    };
});

// Add AgentBearer scheme — separate JWT for mobile agent app
var agentJwtSettings = builder.Configuration.GetSection("AgentJwtSettings").Get<BankingPlatform.Infrastructure.Settings.AgentJwtSettings>();
if (agentJwtSettings != null && !string.IsNullOrEmpty(agentJwtSettings.SecretKey))
{
    builder.Services.AddAuthentication()
        .AddJwtBearer("AgentBearer", options =>
        {
            options.RequireHttpsMetadata = !builder.Environment.IsDevelopment();
            options.SaveToken = true;
            var agentKeyBytes = Convert.FromBase64String(agentJwtSettings.SecretKey);
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                ValidIssuer = agentJwtSettings.Issuer,
                ValidAudience = agentJwtSettings.Audience,
                IssuerSigningKey = new SymmetricSecurityKey(agentKeyBytes),
                ClockSkew = TimeSpan.Zero
            };
        });
}

builder.Services.AddAuthorization();

// Configure Swagger with JWT and Cookie support
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "Banking Platform API",
        Version = "v1",
        Description = "Banking Platform API with JWT Authentication"
    });

    c.AddSecurityDefinition("cookieAuth", new OpenApiSecurityScheme
    {
        Type = SecuritySchemeType.ApiKey,
        In = ParameterLocation.Cookie,
        Name = "AuthToken",
        Description = "Cookie authentication using AuthToken"
    });

    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        Description = "JWT Authorization header using the Bearer scheme. Example: 'Bearer {token}'"
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "cookieAuth" }
            },
            Array.Empty<string>()
        },
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

// Apply CORS early in the pipeline
app.UseCors("_myAllowSpecificOrigins");

// Security headers on every response
app.Use(async (ctx, next) =>
{
    ctx.Response.Headers.Append("X-Frame-Options", "DENY");
    ctx.Response.Headers.Append("X-Content-Type-Options", "nosniff");
    ctx.Response.Headers.Append("X-XSS-Protection", "1; mode=block");
    ctx.Response.Headers.Append("Referrer-Policy", "strict-origin-when-cross-origin");
    ctx.Response.Headers.Append("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
    await next();
});

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "Banking Platform API V1");
        c.RoutePrefix = string.Empty;
        c.ConfigObject.AdditionalItems["withCredentials"] = true;
    });
}
else
{
    app.UseHsts();
    app.Map("/swagger", () => Results.NotFound());
}

//app.UseHttpsRedirection();
app.UseRouting();
app.UseRateLimiter();
app.UseAuthentication();
app.UseMiddleware<BankingPlatform.API.Common.SingleSessionMiddleware>();
app.UseAuthorization();
app.MapControllers().RequireRateLimiting("Api");

// Auto-apply any pending EF Core migrations on startup
//using (var scope = app.Services.CreateScope())
//{
//    var db = scope.ServiceProvider.GetRequiredService<BankingDbContext>();
//    db.Database.Migrate();
//}

// Helper method to validate JWT format
static bool IsValidJwtFormat(string token)
{
    if (string.IsNullOrEmpty(token))
        return false;

    var parts = token.Split('.');
    if (parts.Length != 3)
        return false;

    // Basic base64url validation
    try
    {
        foreach (var part in parts)
        {
            if (string.IsNullOrEmpty(part)) return false;
            var decoded = Convert.FromBase64String(part.Replace('-', '+').Replace('_', '/').PadRight((part.Length + 3) & ~3, '='));
        }
        return true;
    }
    catch
    {
        return false;
    }
}

app.Run();