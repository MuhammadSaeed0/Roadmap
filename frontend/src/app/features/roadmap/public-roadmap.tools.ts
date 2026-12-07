/**
 * The main tools and technologies of each phase, shown on the public roadmap (/roadmap for visitors).
 * Keyed by phase slug (SeedData/roadmap/*.json); ids come from the database and differ between machines.
 * Taken from the phases' topics and lessons; a phase missing here simply shows no tools row.
 * Names are product names, so they are the same in both languages.
 */
export const PHASE_TOOLS: Readonly<Record<string, readonly string[]>> = {
  'csharp-fundamentals': ['C#', '.NET SDK', 'dotnet CLI'],
  'object-oriented-programming': ['C#', '.NET SDK'],
  'modern-csharp': ['C#', 'LINQ', 'async/await'],
  'aspnet-core': ['ASP.NET Core', 'Web API', 'JWT'],
  'ef-core': ['SQL Server', 'SSMS', 'Entity Framework Core'],
  'sql-server-for-dotnet': ['SQL Server', 'T-SQL', 'SSMS', 'Dapper'],
  'typescript': ['HTML', 'CSS', 'JavaScript', 'TypeScript'],
  'angular': ['Angular', 'RxJS', 'Signals'],
  'full-stack-integration': ['Angular', 'ASP.NET Core', 'Postman', 'Chrome DevTools'],
  'testing-basics': ['xUnit'],
  'testing': ['xUnit', 'Moq', 'NSubstitute', 'Vitest'],
  'git-github': ['Git', 'GitHub', 'VS Code'],
  'professional-skills': ['Visual Studio', 'VS Code', 'Serilog', 'Jira'],
  'cloud-devops': ['Docker', 'GitHub Actions', 'Azure DevOps', 'Azure', 'AWS', 'Kubernetes', 'RabbitMQ'],
  'full-stack-projects': ['C#', 'ASP.NET Core', 'EF Core', 'SQL Server', 'Angular'],
};
