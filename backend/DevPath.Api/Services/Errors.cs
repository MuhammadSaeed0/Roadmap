namespace DevPath.Api.Services;

// Services throw these; Middleware/GlobalExceptionHandler turns them into
// RFC 7807 ProblemDetails responses with the right status code. The "code" is a
// stable machine-readable value the Angular app translates into English/Arabic.

public class NotFoundException(string entity, object id)
    : Exception($"{entity} '{id}' was not found.")
{
    public string Entity { get; } = entity;
}

public class BusinessRuleException(string code, string message) : Exception(message)
{
    public string Code { get; } = code;
}

public class RequestValidationException(string field, string code, string message) : Exception(message)
{
    public string Field { get; } = field;
    public string Code { get; } = code;
}

/// <summary>
/// Several fields broke their rules at once (the sign-up form): field name to code, such as fullName → too_short.
/// Sent as a 400 with code "validation_failed", the usual "errors" (an English message per field) and "fields" (the
/// code per field), which the form turns into the same message its own checks show.
/// </summary>
public class FieldsValidationException(IReadOnlyDictionary<string, string> fields) : Exception("One or more fields are not valid.")
{
    public IReadOnlyDictionary<string, string> Fields { get; } = fields;
}

/// <summary>Any other failure with its own status and code, e.g. 401 "invalid_credentials" or 422 "video_not_embeddable".</summary>
public class ApiProblemException(int status, string code, string message) : Exception(message)
{
    public int Status { get; } = status;
    public string Code { get; } = code;
}
