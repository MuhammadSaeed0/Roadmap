import type { DesignConfig, SiteDesignVersion } from './design/design.model';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, InjectionToken, inject, isDevMode, signal } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { ApiError } from './api-error';
import * as M from './models';

/** Base URL of the ASP.NET Core API. Override in app.config.ts if you change the port. */
// Development: the API runs separately on port 5080. Production: the API serves this app, so calls stay on the same origin.
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  factory: () => (isDevMode() ? 'http://localhost:5080/api' : '/api'),
});

type Query = Record<string, string | number | boolean | null | undefined>;

/**
 * The single place where the app talks to the backend. Components never use
 * HttpClient directly. Every method returns a Promise and throws ApiError.
 */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL);
  /** API requests on their way. Background downloads (IdlePreloading) wait for 0 so they never slow down a page's data. */
  readonly inFlight = signal(0);
  /** When the last API request ended (ms since the epoch); 0 before any. */
  lastSettled = 0;

  // ----- Dashboard, roadmap, topics -----
  health() { return this.get<{ status: string; database: string }>('/health'); }
  dashboard() { return this.get<M.Dashboard>('/dashboard'); }
  roadmap() { return this.get<M.Roadmap>('/roadmap'); }
  tracks() { return this.get<M.Tracks>('/tracks'); }
  chooseTrack(slug: string) { return this.put<M.Tracks>('/tracks/active', { slug }); }
  /** Public: phase, topic and built-in path names and ids, no progress (works without an account). */
  catalog() { return this.get<M.Catalog>('/catalog'); }
  glossary(all = false) { return this.get<M.GlossaryTerm[]>('/glossary', { all: all || null }); }
  topics(query: Query) { return this.get<M.PagedResult<M.TopicSummary>>('/topics', query); }
  topic(id: number) { return this.get<M.TopicDetail>(`/topics/${id}`); }
  updateTopicProgress(id: number, body: M.TopicProgressUpdate) { return this.put<unknown>(`/topics/${id}/progress`, body); }
  recommendations(minutes?: number, take = 3) { return this.get<M.Recommendation[]>('/recommendations', { minutes, take }); }
  studyPlan(minutes: number) { return this.get<M.StudyPlan>('/study-plan', { minutes }); }

  // ----- Study sessions -----
  sessions(query: Query = {}) { return this.get<M.StudySession[]>('/study-sessions', query); }
  addSession(body: { topicId: number | null; projectTaskId: number | null; plannedMinutes: number | null; actualMinutes: number; sessionDate: string; note: string | null }) {
    return this.post<M.StudySession>('/study-sessions', body);
  }
  deleteSession(id: number) { return this.delete(`/study-sessions/${id}`); }

  // ----- Projects -----
  projects() { return this.get<M.ProjectSummary[]>('/projects'); }
  project(id: number) { return this.get<M.ProjectDetail>(`/projects/${id}`); }
  updateTask(id: number, status: M.ProjectTaskStatus, blockedReason: string | null = null) {
    return this.put<M.ProjectTask>(`/project-tasks/${id}/progress`, { status, blockedReason });
  }
  setPortfolio(projectId: number, itemId: number, isDone: boolean) {
    return this.put<M.PortfolioItem>(`/projects/${projectId}/portfolio/${itemId}`, { isDone });
  }
  /** Saves the repository and live links together; a new live link is checked before this returns. */
  setRepository(projectId: number, repositoryUrl: string | null, liveUrl: string | null = null) {
    return this.put<M.ProjectLinks>(`/projects/${projectId}/repository`, { repositoryUrl, liveUrl });
  }
  /** HEAD request to the saved live link (10 s timeout): up | down | unknown. */
  checkLiveLink(projectId: number) { return this.post<M.ProjectLinks>(`/projects/${projectId}/live-check`, {}); }
  setShowcase(projectId: number, show: boolean) { return this.put<M.ProjectLinks>(`/projects/${projectId}/showcase`, { show }); }
  /** Public: learners' reviewed projects with a live link, listed by their choice. */
  showcase() { return this.get<M.ShowcaseProject[]>('/showcase'); }

  // ----- Resources -----
  resources(query: Query = {}) { return this.get<M.Resource[]>('/resources', query); }
  verifyResources() { return this.post<M.LinkCheckResult>('/resources/verify', {}); }

  // ----- Practice -----
  practice(query: Query = {}) { return this.get<M.PracticeOverview>('/practice', query); }
  exercise(id: number) { return this.get<M.ExerciseDetail>(`/practice/${id}`); }
  saveAttempt(id: number, answer: string) { return this.put<M.ExerciseDetail>(`/practice/${id}/attempt`, { answer }); }
  revealHint(id: number) { return this.post<M.ExerciseDetail>(`/practice/${id}/hints`, {}); }
  revealSolution(id: number) { return this.post<M.ExerciseDetail>(`/practice/${id}/solution`, {}); }
  setExerciseStatus(id: number, status: M.PracticeStatus) { return this.put<M.ExerciseDetail>(`/practice/${id}/status`, { status }); }
  saveExerciseFiles(id: number, files: M.WorkspaceFile[]) { return this.put<M.ExerciseDetail>(`/practice/${id}/files`, { files }); }
  submitExercise(id: number, files: M.WorkspaceFile[], passed: number, total: number) {
    return this.post<M.ExerciseDetail>(`/practice/${id}/submissions`, { files, passed, total });
  }
  exerciseSubmissions(id: number) { return this.get<M.Submission[]>(`/practice/${id}/submissions`); }
  submission(id: number) { return this.get<M.SubmissionDetail>(`/practice/submissions/${id}`); }
  challenges() { return this.get<M.Challenges>('/challenges'); }
  lessons(topicId: number) { return this.get<M.Lesson[]>(`/topics/${topicId}/lessons`); }
  deepLayer(topicId: number) { return this.get<M.DeepLayer>(`/topics/${topicId}/deeper`); }
  saveExerciseCriteria(id: number, checked: number[]) { return this.put<M.ExerciseDetail>(`/practice/${id}/criteria`, { checked }); }

  // ----- Code Playground -----
  playgroundProjects() { return this.get<M.PlaygroundProjectSummary[]>('/playground/projects'); }
  playgroundProject(id: number) { return this.get<M.PlaygroundProject>(`/playground/projects/${id}`); }
  createPlaygroundProject(body: { name: string; kind: M.WorkspaceKind; template: string | null; files: M.WorkspaceFile[] }) {
    return this.post<M.PlaygroundProject>('/playground/projects', body);
  }
  updatePlaygroundProject(id: number, body: { name?: string; files?: M.WorkspaceFile[] }) {
    return this.put<M.PlaygroundProject>(`/playground/projects/${id}`, body);
  }
  deletePlaygroundProject(id: number) { return this.delete(`/playground/projects/${id}`); }

  // ----- Interviews -----
  interviews(query: Query = {}) { return this.get<M.InterviewList>('/interviews', query); }
  /** The category counters only (questions and ratings per category). */
  interviewCounts(all = false) { return this.get<M.InterviewCategoryStats[]>('/interviews/counts', { all: all || null }); }
  /** One page of questions; category, topicId, difficulty, rating and the search (q) are applied on the server. */
  interviewPage(query: Query) { return this.get<M.InterviewPage>('/interviews/page', query); }
  /** Id, category and difficulty of every question, for the mock interview to choose from. */
  interviewBriefs(all = false) { return this.get<M.InterviewBrief[]>('/interviews/brief', { all: all || null }); }
  /** Full questions by id, in the order given. */
  interviewsByIds(ids: number[]) {
    return this.run(this.http.get<M.InterviewQuestion[]>(`${this.base}/interviews/by-ids`, { params: new HttpParams({ fromObject: { ids: ids.map(String) } }) }));
  }
  interviewQuestion(id: number) { return this.get<M.InterviewQuestion>(`/interviews/${id}`); }
  rateQuestion(id: number, rating: M.InterviewRating) { return this.put<M.InterviewQuestion>(`/interviews/${id}/progress`, { rating }); }

  // ----- Notes -----
  notes(query: Query = {}) { return this.get<M.Note[]>('/notes', query); }
  note(id: number) { return this.get<M.Note>(`/notes/${id}`); }
  createNote(body: M.NoteRequest) { return this.post<M.Note>('/notes', body); }
  updateNote(id: number, body: M.NoteRequest) { return this.put<M.Note>(`/notes/${id}`, body); }
  deleteNote(id: number) { return this.delete(`/notes/${id}`); }

  // ----- Reviews -----
  reviews() { return this.get<M.ReviewQueue>('/reviews'); }
  addReview(topicId: number) { return this.put<M.ReviewState>(`/reviews/${topicId}`, {}); }
  completeReview(topicId: number, confidence: number) { return this.post<M.ReviewState>(`/reviews/${topicId}/complete`, { confidence }); }
  removeReview(topicId: number) { return this.delete(`/reviews/${topicId}`); }
  /** Flashcards for a quick review of one topic. Reading them changes nothing; completeReview reschedules. */
  reviewCards(topicId: number) { return this.get<M.FlashcardDeck>(`/reviews/${topicId}/cards`); }

  // ----- Insights -----
  progress() { return this.get<M.ProgressReport>('/progress'); }
  weekly(weekOf?: string) { return this.get<M.WeeklyReview>('/progress/weekly', { weekOf }); }
  careerReadiness() { return this.get<M.CareerReadiness>('/career-readiness'); }
  marketGap(country?: M.JobCountry | null, roleType?: M.JobRoleType | null) {
    return this.get<M.MarketGap>('/market-gap', { country: country ?? undefined, roleType: roleType ?? undefined });
  }
  marketGapMine() { return this.get<M.MarketGapMine>('/market-gap/mine'); }
  // ----- Interview English progress (the recordings stay in the browser) -----
  englishProgress() { return this.get<M.InterviewEnglishProgress[]>('/interview-english'); }
  recordEnglishAttempt(id: string, body: { lastAttemptAt?: string; criteria?: Record<string, boolean> }) {
    return this.put<M.InterviewEnglishProgress>(`/interview-english/${encodeURIComponent(id)}/attempt`, body);
  }
  setEnglishCriteria(id: string, criteria: Record<string, boolean>) {
    return this.put<M.InterviewEnglishProgress>(`/interview-english/${encodeURIComponent(id)}/criteria`, { criteria });
  }

  // ----- Anonymous interview experiences -----
  interviewExperiences(query: Query = {}) { return this.get<M.InterviewExperienceList>('/interview-experiences', query); }
  experienceQuestionCounts() { return this.get<M.ExperienceQuestionCount[]>('/interview-experiences/question-counts'); }
  submitExperience(body: M.SubmitExperience) { return this.post<{ id: number; status: M.ExperienceStatus }>('/interview-experiences', body); }
  adminExperiences(status: M.ExperienceStatus | null) { return this.get<M.AdminExperience[]>('/admin/interview-experiences', { status }); }
  reviewExperience(id: number, decision: 'approve' | 'reject', reason: string | null) {
    return this.post<M.AdminExperience>(`/admin/interview-experiences/${id}/review`, { decision, reason });
  }
  rematchExperience(id: number) { return this.post<M.AdminExperience>(`/admin/interview-experiences/${id}/match`, {}); }
  setExperienceMatch(matchId: number, status: M.ExperienceMatchStatus) {
    return this.put<M.AdminExperience>(`/admin/interview-experiences/matches/${matchId}`, { status });
  }
  skillLevel() { return this.get<M.SkillLevel>('/skill-level'); }
  xpHistory(page = 1, pageSize = 20) { return this.get<M.XpHistory>('/skill-level/history', { page, pageSize }); }
  projectAssessment(projectId: number) { return this.get<M.ProjectAssessment>(`/projects/${projectId}/assessment`); }
  saveProjectAssessment(projectId: number, body: { scores: Record<string, number>; notes: string | null }) {
    return this.put<M.ProjectAssessment>(`/projects/${projectId}/assessment`, body);
  }
  search(q: string) { return this.get<M.SearchResult>('/search', { q }); }
  preferences() { return this.get<M.Preferences>('/preferences'); }
  savePreferences(body: M.Preferences) { return this.put<M.Preferences>('/preferences', body); }
  /** The weekly email's unsubscribe link (works signed out; the token names the account). */
  unsubscribeDigest(token: string) { return this.post<void>('/digest/unsubscribe', { token }); }

  // ----- Topic videos -----
  topicVideos(topicId: number) { return this.get<M.TopicVideos>(`/topics/${topicId}/videos`); }
  videoLibrary(language: M.VideoLanguage | null = null, all = false) { return this.get<M.VideoLibrary>(`/videos/library`, { language, all: all || null }); }
  /** The /videos page: phases and topics with counts first, then a phase's videos when it is opened, and server search. */
  videoOutline(all = false) { return this.get<M.VideoOutline>(`/videos/library/outline`, { all: all || null }); }
  videoPhase(phaseId: number, all = false) { return this.get<M.VideoLibraryTopic[]>(`/videos/library/phases/${phaseId}`, { all: all || null }); }
  videoSearch(q: string, all = false) { return this.get<M.VideoLibrary['phases']>(`/videos/library/search`, { q, all: all || null }); }
  savedVideos() { return this.get<M.SavedVideo[]>(`/videos/saved`); }
  /** The API checks the link with YouTube before saving it. */
  addTopicVideo(topicId: number, url: string) { return this.post<M.TopicVideo>(`/topics/${topicId}/videos`, { url }); }
  removeTopicVideo(id: number) { return this.delete(`/topic-videos/${id}`); }
  taskVideos(taskId: number) { return this.get<M.TopicVideos>(`/project-tasks/${taskId}/videos`); }

  // ----- Topic quizzes -----
  /** Questions come without their answers; the API grades the submission. */
  quiz(topicId: number, level: M.QuizLevel) { return this.get<M.Quiz>(`/topics/${topicId}/quiz`, { level }); }
  submitQuiz(topicId: number, level: M.QuizLevel, answers: { questionId: number; choice: number }[]) {
    return this.post<M.QuizResult>(`/topics/${topicId}/quiz`, { level, answers });
  }
  // ----- Placement check -----
  /** Two questions per phase for the first phases, without their answers. */
  placement() { return this.get<M.PlacementQuiz>('/placement'); }
  /** Grades per phase; marks nothing. */
  gradePlacement(answers: { questionId: number; choice: number }[]) { return this.post<M.PlacementResult>('/placement/grade', { answers }); }
  /** Marks every topic of the chosen phases as already known, after the learner confirms. */
  applyPlacement(phaseIds: number[]) { return this.post<M.PlacementApplied>('/placement/apply', { phaseIds }); }
  setVideoProgress(topicId: number, videoId: string, flags: { isWatched: boolean; isBookmarked: boolean }) {
    return this.put<void>(`/videos/${encodeURIComponent(videoId)}/progress`, { topicId, ...flags });
  }

  // ----- Discussions -----
  discussions(query: Query = {}) { return this.get<M.PagedDiscussions>('/discussions', query); }
  discussion(id: number) { return this.get<M.DiscussionDetail>(`/discussions/${id}`); }
  createDiscussion(body: { topicId: number; title: string; body: string; guidedProjectId?: number | null; guidedStepOrder?: number | null }) {
    return this.post<M.DiscussionDetail>('/discussions', body);
  }
  updateDiscussion(id: number, body: { title: string; body: string }) {
    return this.put<M.DiscussionDetail>(`/discussions/${id}`, body);
  }
  deleteDiscussion(id: number) { return this.delete(`/discussions/${id}`); }
  createReply(discussionId: number, body: { body: string }) {
    return this.post<M.ReplyDto>(`/discussions/${discussionId}/replies`, body);
  }
  updateReply(discussionId: number, replyId: number, body: { body: string }) {
    return this.put<M.ReplyDto>(`/discussions/${discussionId}/replies/${replyId}`, body);
  }
  deleteReply(discussionId: number, replyId: number) { return this.delete(`/discussions/${discussionId}/replies/${replyId}`); }
  acceptReply(discussionId: number, replyId: number) { return this.post<void>(`/discussions/${discussionId}/accept`, { replyId }); }
  voteDiscussion(discussionId: number, value: number) { return this.post<{ score: number }>(`/discussions/${discussionId}/vote`, { value }); }
  voteReply(discussionId: number, replyId: number, value: number) {
    return this.post<{ score: number }>(`/discussions/${discussionId}/replies/${replyId}/vote`, { value });
  }
  pinDiscussion(id: number) { return this.post<{ isPinned: boolean }>(`/discussions/${id}/pin`, {}); }

  // ----- Notifications -----
  notifications(query: Query = {}) { return this.get<M.PagedNotifications>('/notifications', query); }
  unreadCount() { return this.get<M.UnreadCount>('/notifications/count'); }
  markNotificationsRead(ids: number[]) { return this.post<void>('/notifications/read', { ids }); }
  markAllNotificationsRead() { return this.post<void>('/notifications/read-all', {}); }

  // ----- Learning Paths -----
  paths() { return this.get<M.PathSummary[]>('/paths'); }
  path(id: number) { return this.get<M.PathDetail>(`/paths/${id}`); }
  createPath(body: { nameEn: string; nameAr: string; descriptionEn: string; descriptionAr: string; iconName: string; topicIds: number[] }) {
    return this.post<M.PathDetail>('/paths', body);
  }
  updatePath(id: number, body: { nameEn: string; nameAr: string; descriptionEn: string; descriptionAr: string; iconName: string; topicIds: number[] }) {
    return this.put<M.PathDetail>(`/paths/${id}`, body);
  }
  deletePath(id: number) { return this.delete(`/paths/${id}`); }
  activatePath(id: number) { return this.post<void>(`/paths/${id}/activate`, {}); }
  deactivatePath(id: number) { return this.delete(`/paths/${id}/activate`); }
  activePaths() { return this.get<M.PathSummary[]>('/paths/active'); }

  // ----- Project library -----
  guidedProjects(all = false) { return this.get<M.GuidedProjectSummary[]>('/guided-projects', { all: all || null }); }
  guidedProject(id: number) { return this.get<M.GuidedProjectDetail>(`/guided-projects/${id}`); }
  /** Null (204) when the learner has no library project in progress. */
  currentGuidedProject() { return this.get<M.CurrentGuidedProject | null>('/guided-projects/current'); }
  setGuidedRepository(id: number, repositoryUrl: string | null) { return this.put<void>(`/guided-projects/${id}/repository`, { repositoryUrl }); }
  setGuidedStep(id: number, stepId: number, done: boolean) { return this.put<void>(`/guided-projects/${id}/steps/${stepId}`, { done }); }

  // ----- Peer reviews -----
  reviewRequests() { return this.get<M.ReviewRequestLists>('/review-requests'); }
  openReviewCount() { return this.get<{ count: number }>('/review-requests/open-count'); }
  /** The account's latest request for this project; null (204) when there is none. */
  projectReviewRequest(projectId: number) { return this.get<M.ReviewRequest | null>(`/projects/${projectId}/review-request`); }
  requestReview(projectId: number) { return this.post<M.ReviewRequest>(`/projects/${projectId}/review-requests`, {}); }
  /** All of the account's requests for a project, newest first. */
  projectReviewRequests(projectId: number) { return this.get<M.ReviewRequest[]>(`/projects/${projectId}/review-requests`); }
  /** Admin: every request, optionally of one status. */
  adminReviewRequests(status: M.ReviewStatus | null) {
    return this.get<M.ReviewRequestLists>(`/admin/review-requests${status ? `?status=${status}` : ''}`);
  }
  /** Admin: reject a request (cancel) or put it back in the open list (reopen). */
  adminUpdateReview(id: number, action: 'cancel' | 'reopen') { return this.patch<M.ReviewRequest>(`/admin/review-requests/${id}`, { action }); }
  guidedReviewRequest(id: number) { return this.get<M.ReviewRequest | null>(`/guided-projects/${id}/review-request`); }
  requestGuidedReview(id: number) { return this.post<M.ReviewRequest>(`/guided-projects/${id}/review-request`, {}); }
  claimReview(id: number) { return this.post<M.ReviewRequest>(`/review-requests/${id}/claim`, {}); }
  releaseReview(id: number) { return this.post<M.ReviewRequest>(`/review-requests/${id}/release`, {}); }
  submitReview(id: number, body: M.SubmitReview) {
    return this.put<M.ReviewRequest>(`/review-requests/${id}/review`, body);
  }
  cancelReview(id: number) { return this.delete(`/review-requests/${id}`); }

  // ----- Public profile -----
  profileSettings() { return this.get<M.ProfileSettings>('/profile'); }
  updateProfileSettings(body: M.ProfileSettings) { return this.put<M.ProfileSettings>('/profile', body); }
  publicProfile(handle: string) { return this.get<M.PublicProfile>(`/profiles/${encodeURIComponent(handle)}`); }
  /** Issues the learner's certificate for a finished phase the first time, then returns the same one. */
  issueCertificate(phaseId: number) { return this.post<M.Certificate>('/certificates', { phaseId }); }
  myCertificates() { return this.get<M.MyCertificate[]>('/certificates'); }
  certificate(code: string) { return this.get<M.PublicCertificate>(`/certificates/${encodeURIComponent(code)}`); }

  // ----- site design (main administrator only) -----
  designVersions() { return this.get<SiteDesignVersion[]>('/design/versions'); }
  createDesign(body: { name: string; config: DesignConfig }) { return this.post<SiteDesignVersion>('/design/versions', body); }
  updateDesign(id: number, body: { name: string; config: DesignConfig }) { return this.put<SiteDesignVersion>(`/design/versions/${id}`, body); }
  publishDesign(id: number) { return this.post<SiteDesignVersion>(`/design/versions/${id}/publish`, {}); }
  deleteDesign(id: number) { return this.delete(`/design/versions/${id}`); }
  resetDesign() { return this.post<void>('/design/reset', {}); }

  // ----- plumbing -----
  /**
   * GET requests started early for a page that is about to make them (see {@link prefetchTopic}). Each is handed out
   * once, to the first matching get() within a few seconds, then forgotten, so nothing stale is ever served.
   */
  private readonly prefetched = new Map<string, { at: number; promise: Promise<unknown> }>();
  private static readonly PrefetchMs = 10_000;

  private key(path: string, query: Query): string {
    return path + '?' + toParams(query).toString();
  }

  private get<T>(path: string, query: Query = {}): Promise<T> {
    const key = this.key(path, query);
    const early = this.prefetched.get(key);
    if (early) {
      this.prefetched.delete(key);
      if (Date.now() - early.at < ApiService.PrefetchMs) return early.promise as Promise<T>;
    }
    return this.run(this.http.get<T>(this.base + path, { params: toParams(query) }));
  }

  private prefetch(path: string, query: Query = {}): void {
    const key = this.key(path, query);
    if (this.prefetched.has(key)) return;
    const promise = this.run(this.http.get(this.base + path, { params: toParams(query) }));
    promise.catch(() => undefined); // a failed early request is reported when (and if) the page asks for it
    this.prefetched.set(key, { at: Date.now(), promise });
  }

  /**
   * The topic page shows its lessons, videos and discussions only once the topic itself has arrived; starting their
   * requests together with it saves a full round trip to the server on every topic page.
   */
  prefetchTopic(topicId: number): void {
    this.prefetch(`/topics/${topicId}/lessons`);
    this.prefetch(`/topics/${topicId}/videos`);
    this.prefetch('/discussions', { topicId, sort: 'votes' });
  }
  private post<T>(path: string, body: unknown): Promise<T> {
    return this.run(this.http.post<T>(this.base + path, body));
  }
  private put<T>(path: string, body: unknown): Promise<T> {
    return this.run(this.http.put<T>(this.base + path, body));
  }
  private patch<T>(path: string, body: unknown): Promise<T> {
    return this.run(this.http.patch<T>(this.base + path, body));
  }
  private delete(path: string): Promise<void> {
    return this.run(this.http.delete<void>(this.base + path));
  }

  private async run<T>(request: Observable<T>): Promise<T> {
    this.inFlight.update((n) => n + 1);
    try {
      return await firstValueFrom(request);
    } catch (e) {
      throw ApiError.from(e);
    } finally {
      this.inFlight.update((n) => n - 1);
      this.lastSettled = Date.now();
    }
  }
}

function toParams(query: Query): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== null && value !== undefined && value !== '') params = params.set(key, String(value));
  }
  return params;
}
