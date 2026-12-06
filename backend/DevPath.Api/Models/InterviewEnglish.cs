namespace DevPath.Api.Models;

/// <summary>
/// One Interview-English exercise the learner recorded at least once (/interviews, English mode): when it was last
/// recorded and the learner's self-rating. The recordings themselves never reach the server.
/// </summary>
public class InterviewEnglishAttempt : IUserOwned
{
    public string UserId { get; set; } = "";
    /// <summary>The exercise id from the frontend's interview-english.data.ts, such as "about-yourself".</summary>
    public required string ExerciseId { get; set; }
    public DateTime LastAttemptAt { get; set; }
    /// <summary>JSON object of criterion key to true/false, such as {"structure":true}.</summary>
    public string Criteria { get; set; } = "{}";
}
