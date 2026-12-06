namespace DevPath.Api.DTOs;

public record InterviewEnglishProgressDto(string ExerciseId, DateTime LastAttemptAt, IReadOnlyDictionary<string, bool> Criteria);

/// <summary>An attempt; LastAttemptAt and Criteria are sent only when moving progress kept in the browser before.</summary>
public record InterviewEnglishAttemptRequest(DateTime? LastAttemptAt, Dictionary<string, bool>? Criteria);

public record InterviewEnglishCriteriaRequest(Dictionary<string, bool>? Criteria);
