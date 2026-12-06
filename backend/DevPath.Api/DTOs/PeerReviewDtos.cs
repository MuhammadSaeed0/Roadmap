namespace DevPath.Api.DTOs;

/// <summary>A review request as one of its two parties (or an eligible reviewer) sees it. Never includes an email.</summary>
public record ReviewRequestDto(
    int Id, int? ProjectId, string ProjectTitleEn, string ProjectTitleAr, string TechStack,
    string RequesterName, string RepositoryUrl, string Status, string? ReviewerName,
    bool IsMine, bool IsReviewer, IReadOnlyDictionary<string, int>? Scores, string? Notes,
    DateTime CreatedAt, DateTime? ClaimedAt, DateTime? CompletedAt,
    /// <summary>Set instead of ProjectId when the request is for a Project library project.</summary>
    int? GuidedProjectId = null,
    /// <summary>Portfolio checklist key → "pass" or "needsWork", once a main-project review is done.</summary>
    IReadOnlyDictionary<string, string>? Criteria = null,
    /// <summary>The three fixes the reviewer asked for.</summary>
    IReadOnlyList<string>? ThreeFixes = null,
    /// <summary>The requester's progress on the project (0-100) now, so the reviewer sees how far it got.</summary>
    double? Progress = null);

/// <summary>One item of the portfolio checklist, the review form's pass/needs-work criteria.</summary>
public record ReviewChecklistItemDto(string Key, string TitleEn, string TitleAr, string DescriptionEn, string DescriptionAr);

public record ReviewRequestListsDto(
    IReadOnlyList<string> Criteria,
    IReadOnlyList<ReviewRequestDto> Open,
    IReadOnlyList<ReviewRequestDto> Requested,
    IReadOnlyList<ReviewRequestDto> Reviewing,
    IReadOnlyList<ReviewChecklistItemDto>? Checklist = null,
    /// <summary>Admins only: every request, newest first (filtered by ?status= on the admin route).</summary>
    IReadOnlyList<ReviewRequestDto>? All = null,
    bool IsAdmin = false);

public record SubmitReviewRequest(Dictionary<string, int> Scores, string? Notes,
    Dictionary<string, string>? Criteria = null, List<string>? ThreeFixes = null);

/// <summary>Admin change of a request: "cancel" (reject) or "reopen" (back to the open list, reviewer cleared).</summary>
public record AdminReviewUpdate(string Action);

/// <summary>How many open requests the current account can review.</summary>
public record OpenReviewCountDto(int Count);
