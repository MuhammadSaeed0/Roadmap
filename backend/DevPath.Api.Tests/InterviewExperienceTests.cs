using System.Net;
using System.Net.Http.Json;
using System.Text.Json.Nodes;
using DevPath.Api.Services;

namespace DevPath.Api.Tests;

/// <summary>Anonymous interview experiences: the form's rules, moderation, the public list and the question-bank links.</summary>
public class InterviewExperienceTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private const string BankQuestion = "What is the difference between a value type and a reference type?";

    private static async Task<JsonNode> Json(HttpResponseMessage response)
    {
        var body = await response.Content.ReadAsStringAsync();
        Assert.True(response.IsSuccessStatusCode, $"{(int)response.StatusCode}: {body}");
        return JsonNode.Parse(body)!;
    }

    /// <summary>A unique word without digits: a run of digits would be refused as a phone number.</summary>
    private static string Letters() => new(Guid.NewGuid().ToString("N")[..16].Select(c => char.IsDigit(c) ? (char)('g' + c - '0') : c).ToArray());

    private static async Task<string?> Code(HttpResponseMessage response) =>
        JsonNode.Parse(await response.Content.ReadAsStringAsync())?["code"]?.GetValue<string>();

    private static object Experience(string[]? questions = null, string roleTitle = "Junior .NET developer", string? notes = null) => new
    {
        country = "EG", companySize = "Mid", roleType = "Backend", roleTitle,
        stages = new object[]
        {
            new { name = "HR call", kind = "Screening", durationMinutes = 20, notes },
            new { name = "Technical", kind = "Technical", durationMinutes = 60, notes = (string?)null },
        },
        questions = questions ?? ["What's the difference between value types and reference types?", "Tell me about your last project", "How does async/await work in C#?"],
        takeHome = new { description = "A small Web API with tests", hours = 4 },
        outcome = "Offer", interviewedAt = "2026-11-01", publishConsent = true,
    };

    [Fact]
    public async Task A_submission_is_hidden_until_approved_and_a_confirmed_match_counts_on_the_question()
    {
        var learner = await factory.CreateUserClientAsync();
        var (admin, _) = await factory.CreateAdminClientAsync();
        var title = $"Backend role {Letters()}";
        var sent = await learner.PostAsJsonAsync("/api/interview-experiences", Experience(roleTitle: title));
        Assert.Equal(HttpStatusCode.Created, sent.StatusCode);
        var id = (await Json(sent))["id"]!.GetValue<int>();

        var anonymous = factory.CreateClient();
        var before = await Json(await anonymous.GetAsync($"/api/interview-experiences?q={Uri.EscapeDataString(title)}"));
        Assert.Empty(before["items"]!.AsArray());

        // Pending in the admin list, then approved: the matching job suggests the bank question.
        var pending = (await Json(await admin.GetAsync("/api/admin/interview-experiences?status=Pending"))).AsArray();
        Assert.Contains(pending, e => e!["id"]!.GetValue<int>() == id);
        var approved = await Json(await admin.PostAsJsonAsync($"/api/admin/interview-experiences/{id}/review", new { decision = "approve" }));
        Assert.Equal("Approved", approved["status"]!.GetValue<string>());
        var match = approved["matches"]!.AsArray().First(m => m!["questionIndex"]!.GetValue<int>() == 0
            && m["questionEn"]!.GetValue<string>() == BankQuestion)!;
        Assert.Equal("Suggested", match["status"]!.GetValue<string>());
        var questionId = match["questionId"]!.GetValue<int>();

        int CountFor(JsonNode counts) => counts.AsArray().FirstOrDefault(c => c!["questionId"]!.GetValue<int>() == questionId)?["count"]?.GetValue<int>() ?? 0;
        var countBefore = CountFor(await Json(await anonymous.GetAsync("/api/interview-experiences/question-counts")));

        // Public now, but the suggestion isn't counted until it is confirmed.
        var list = await Json(await anonymous.GetAsync($"/api/interview-experiences?q={Uri.EscapeDataString(title)}"));
        var item = Assert.Single(list["items"]!.AsArray())!;
        Assert.Null(item["questions"]![0]!["questionId"]);
        Assert.True(list["approvedCount"]!.GetValue<int>() >= 1);
        Assert.NotNull(list["from"]);

        await Json(await admin.PutAsJsonAsync($"/api/admin/interview-experiences/matches/{match["id"]!.GetValue<int>()}", new { status = "Confirmed" }));
        Assert.Equal(countBefore + 1, CountFor(await Json(await anonymous.GetAsync("/api/interview-experiences/question-counts"))));

        var byQuestion = await Json(await anonymous.GetAsync($"/api/interview-experiences?questionId={questionId}"));
        Assert.Contains(byQuestion["items"]!.AsArray(), e => e!["id"]!.GetValue<int>() == id);
        Assert.Equal(questionId, byQuestion["items"]!.AsArray().First(e => e!["id"]!.GetValue<int>() == id)!["questions"]![0]!["questionId"]!.GetValue<int>());

        // The "From the market" chip on /interviews.
        var market = await Json(await learner.GetAsync("/api/interviews/page?market=true&all=true&pageSize=50"));
        Assert.Contains(market["items"]!.AsArray(), q => q!["id"]!.GetValue<int>() == questionId);
        Assert.True(market["totalCount"]!.GetValue<int>() < 200);
    }

    [Theory]
    [InlineData("Send your CV to hr@company.com please", "email")]
    [InlineData("Apply at https://jobs.example.org", "url")]
    [InlineData("See careers.company.com/jobs", "url")]
    [InlineData("Call me on 0100 123 4567", "phone")]
    [InlineData("رقمي ٠١٠٠١٢٣٤٥٦٧", "phone")]
    public async Task Personal_data_in_a_question_is_refused(string question, string kind)
    {
        Assert.Equal(kind, InterviewExperienceService.PersonalDataIn(question));
        var learner = await factory.CreateUserClientAsync();
        var response = await learner.PostAsJsonAsync("/api/interview-experiences",
            Experience(["What is DI?", question, "What is EF Core tracking?"]));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("personal_data", await Code(response));
    }

    [Theory]
    [InlineData("What does System.IO do in ASP.NET Core?")]
    [InlineData("What is O(n log n) and Big-O for 2 loops in 2024?")]
    [InlineData("Explain Node.js vs .NET 8 and C# 12")]
    public void Ordinary_technical_text_is_not_personal_data(string text) =>
        Assert.Null(InterviewExperienceService.PersonalDataIn(text));

    [Fact]
    public async Task Personal_data_in_the_notes_is_refused_too_and_three_questions_are_required()
    {
        var learner = await factory.CreateUserClientAsync();
        var notes = await learner.PostAsJsonAsync("/api/interview-experiences", Experience(notes: "Ask for Ahmed: ahmed@corp.io"));
        Assert.Equal("personal_data", await Code(notes));

        var few = await learner.PostAsJsonAsync("/api/interview-experiences", Experience(["One?", "Two?", "  "]));
        Assert.Equal(HttpStatusCode.BadRequest, few.StatusCode);
        Assert.Equal("too_few_questions", await Code(few));
    }

    [Fact]
    public async Task Consent_and_sign_in_are_required()
    {
        var anonymous = factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.PostAsJsonAsync("/api/interview-experiences", Experience())).StatusCode);

        var learner = await factory.CreateUserClientAsync();
        var body = JsonNode.Parse(System.Text.Json.JsonSerializer.Serialize(Experience()))!;
        body["publishConsent"] = false;
        var response = await learner.PostAsJsonAsync("/api/interview-experiences", body);
        Assert.Equal("consent_required", await Code(response));
    }

    [Fact]
    public async Task Only_administrators_moderate_and_a_rejected_experience_stays_hidden()
    {
        var learner = await factory.CreateUserClientAsync();
        Assert.Equal(HttpStatusCode.Forbidden, (await learner.GetAsync("/api/admin/interview-experiences")).StatusCode);

        var title = $"Rejected role {Letters()}";
        var id = (await Json(await learner.PostAsJsonAsync("/api/interview-experiences", Experience(roleTitle: title))))["id"]!.GetValue<int>();
        Assert.Equal(HttpStatusCode.Forbidden,
            (await learner.PostAsJsonAsync($"/api/admin/interview-experiences/{id}/review", new { decision = "approve" })).StatusCode);

        var (admin, _) = await factory.CreateAdminClientAsync();
        var rejected = await Json(await admin.PostAsJsonAsync($"/api/admin/interview-experiences/{id}/review",
            new { decision = "reject", reason = "Too short" }));
        Assert.Equal("Rejected", rejected["status"]!.GetValue<string>());
        Assert.Equal("Too short", rejected["reviewReason"]!.GetValue<string>());
        Assert.Empty((await Json(await factory.CreateClient().GetAsync($"/api/interview-experiences?q={Uri.EscapeDataString(title)}")))["items"]!.AsArray());
    }

    [Fact]
    public async Task Submissions_are_limited_per_account_per_day()
    {
        var learner = await factory.CreateUserClientAsync();
        for (var i = 0; i < 3; i++)
            Assert.Equal(HttpStatusCode.Created, (await learner.PostAsJsonAsync("/api/interview-experiences", Experience())).StatusCode);
        var fourth = await learner.PostAsJsonAsync("/api/interview-experiences", Experience());
        Assert.Equal(HttpStatusCode.TooManyRequests, fourth.StatusCode);
        Assert.Equal("rate_limited", await Code(fourth));

        // Another account is counted on its own.
        var other = await factory.CreateUserClientAsync();
        Assert.Equal(HttpStatusCode.Created, (await other.PostAsJsonAsync("/api/interview-experiences", Experience())).StatusCode);
    }

    [Fact]
    public void Similarity_ignores_case_punctuation_and_arabic_letter_forms()
    {
        Assert.True(InterviewExperienceService.Similarity("What's the difference between value types and reference types?", BankQuestion)
            >= InterviewExperienceService.MatchThreshold);
        Assert.True(InterviewExperienceService.Similarity("إيه الفرق بين ال value type و ال reference type؟", "ايه الفرق بين value type و reference type")
            >= 0.8);
        Assert.True(InterviewExperienceService.Similarity("Tell me about yourself", BankQuestion) < InterviewExperienceService.MatchThreshold);
    }
}
