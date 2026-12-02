using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace BankingPlatform.API.Common
{
    /// <summary>
    /// Global action filter that validates the branchId query parameter against
    /// the authenticated user's JWT claim. Prevents IDOR cross-branch data access.
    /// Super-users (isSu=true) may access any branch.
    /// Actions without a branchId parameter are unaffected.
    /// </summary>
    public class BranchIdValidationFilter : IActionFilter
    {
        // All parameter name spellings used across controllers for a branch identifier.
        private static readonly string[] BranchParamNames = ["branchId", "branchid", "brId"];

        public void OnActionExecuting(ActionExecutingContext context)
        {
            // Only check authenticated endpoints
            if (!context.HttpContext.User.Identity?.IsAuthenticated ?? true)
                return;

            // Look for a branch-id parameter under any of the known spellings
            object? value = null;
            foreach (var name in BranchParamNames)
            {
                if (context.ActionArguments.TryGetValue(name, out value))
                    break;
            }
            if (value == null) return;

            if (value is not int requestedBranchId)
                return;

            if (!ClaimsHelper.BranchMatches(context.HttpContext.User, requestedBranchId))
            {
                context.Result = new ForbidResult();
            }
        }

        public void OnActionExecuted(ActionExecutedContext context) { }
    }
}
