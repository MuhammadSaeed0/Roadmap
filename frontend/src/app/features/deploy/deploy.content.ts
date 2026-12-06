/**
 * The /deploy guide ("دليل النشر"): put a project's ASP.NET Core API, its database and its Angular app online for free,
 * step by step, with commands to copy. Arabic first; the English text says the same. Code blocks are never translated.
 */
export interface DeployStep { title: string; body: string; code?: string; lang?: string; }
export interface DeployOption { title: string; when: string; steps: DeployStep[]; }
export interface DeploySection { id: string; title: string; lead: string; options: DeployOption[]; }
export interface DeployIssue { title: string; body: string; code?: string; lang?: string; }
export interface DeployContent { lead: string; before: string[]; sections: DeploySection[]; troubleshooting: DeployIssue[]; finish: string; }

const PUBLISH = 'dotnet publish -c Release -o ./publish';

const DOCKERFILE = `FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY . .
RUN dotnet publish MyApi/MyApi.csproj -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "MyApi.dll"]`;

const SQLSERVER_ENV = 'ConnectionStrings__Default=Server=sqlXXXX.site4now.net;Database=db_xxx;User Id=db_xxx_admin;Password=********;TrustServerCertificate=True';

const NPGSQL_PACKAGE = 'dotnet add package Npgsql.EntityFrameworkCore.PostgreSQL';

const PROVIDER_SWITCH = `var connection = builder.Configuration.GetConnectionString("Default");
if (builder.Environment.IsProduction())
    builder.Services.AddDbContext<AppDbContext>(o => o.UseNpgsql(connection));
else
    builder.Services.AddDbContext<AppDbContext>(o => o.UseSqlServer(connection));`;

const APPSETTINGS_PROD = `{
  "ConnectionStrings": {
    "Default": "set it on the host, not in the repository"
  },
  "Cors": {
    "Origins": [ "https://my-app.pages.dev" ]
  }
}`;

const MIGRATE_ON_START = `using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    db.Database.Migrate();
}`;

const POSTGRES_MIGRATION = 'dotnet ef migrations add InitialPostgres --output-dir Migrations/Postgres';

const ENVIRONMENTS = `// src/environments/environment.ts (your machine)
export const environment = { apiBaseUrl: 'https://localhost:5001/api' };

// src/environments/environment.prod.ts (the live site)
export const environment = { apiBaseUrl: 'https://my-api.runasp.net/api' };`;

const FILE_REPLACEMENTS = `"configurations": {
  "production": {
    "fileReplacements": [
      { "replace": "src/environments/environment.ts", "with": "src/environments/environment.prod.ts" }
    ]
  }
}`;

const NG_BUILD = 'npx ng build --configuration production';
const REDIRECTS = '/*    /index.html   200';

const CORS = `builder.Services.AddCors(o => o.AddPolicy("site", p => p
    .WithOrigins(builder.Configuration.GetSection("Cors:Origins").Get<string[]>() ?? [])
    .AllowAnyHeader()
    .AllowAnyMethod()));
// ...
app.UseCors("site");`;

const STDOUT_LOG = '<aspNetCore processPath="dotnet" arguments=".\\MyApi.dll" stdoutLogEnabled="true" stdoutLogFile=".\\logs\\stdout" />';

export const DEPLOY_AR: DeployContent = {
  lead: 'صاحب الشغل بيفتح المشروع من موبايله قبل ما يقرا الكود. الدليل ده بيوصلك لرابط حي لمشروعك ببلاش: الـ API، وقاعدة البيانات، وواجهة Angular.',
  before: [
    'المشروع شغال على جهازك من غير أخطاء، والاختبارات ناجحة.',
    'الكود مرفوع على GitHub، ومفيش كلمات سر أو connection strings في المستودع.',
    'خلّي كل الأسرار في متغيرات بيئة على الاستضافة، مش في appsettings.json.',
  ],
  sections: [
    {
      id: 'api', title: 'أولًا: الـ API بتاع ASP.NET Core',
      lead: 'اختار استضافة واحدة من الاتنين. MonsterASP أسهل لو مشروعك SQL Server، وRender مناسب لو حابب Docker.',
      options: [
        {
          title: 'استضافة ASP.NET مجانية على MonsterASP', when: 'الأسهل للمبتدئين، وفيها SQL Server مجاني على نفس الاستضافة.',
          steps: [
            { title: 'اعمل حساب وموقع', body: 'سجّل في monsterasp.net، واعمل Website جديد، وهتاخد عنوان زي my-api.runasp.net.' },
            { title: 'جهّز ملفات النشر', body: 'من فولدر مشروع الـ API شغّل الأمر ده:', code: PUBLISH, lang: 'bash' },
            { title: 'ارفع الملفات', body: 'نزّل ملف Publish Profile من لوحة التحكم واستخدمه من Visual Studio (Publish ثم Import Profile)، أو ارفع محتوى فولدر publish بالـ FTP.' },
            { title: 'جرّب', body: 'افتح https://my-api.runasp.net/swagger أو أي endpoint بسيط، لازم يرد.' },
          ],
        },
        {
          title: 'Render باستخدام Dockerfile', when: 'لو عايز تتعلم Docker، أو مشروعك مش هيستخدم SQL Server.',
          steps: [
            { title: 'ضيف Dockerfile', body: 'في جذر المستودع، وغيّر MyApi لاسم مشروعك:', code: DOCKERFILE, lang: 'dockerfile' },
            { title: 'اعمل Web Service', body: 'في render.com اختار New ثم Web Service، واربط المستودع، واختار Docker. Render بيبني الصورة لوحده مع كل push.' },
            { title: 'ضيف متغيرات البيئة', body: 'من Environment ضيف ConnectionStrings__Default وASPNETCORE_ENVIRONMENT=Production.' },
            { title: 'استنى أول تشغيل', body: 'الخطة المجانية بتنام لما مفيش زيارات، فأول طلب بعد النوم بياخد حوالي دقيقة. ده طبيعي.' },
          ],
        },
      ],
    },
    {
      id: 'database', title: 'ثانيًا: قاعدة البيانات',
      lead: 'الـ API محتاج قاعدة بيانات أونلاين. خلّي الـ connection string في متغير بيئة اسمه ConnectionStrings__Default.',
      options: [
        {
          title: 'SQL Server مجاني على نفس الاستضافة', when: 'لو الـ API على MonsterASP ومشروعك SQL Server من الأول.',
          steps: [
            { title: 'اعمل قاعدة بيانات', body: 'من لوحة MonsterASP افتح Databases واعمل MSSQL Database، وانسخ بيانات الاتصال.' },
            { title: 'حطّ الـ connection string', body: 'في إعدادات الموقع على الاستضافة، مش في المستودع:', code: SQLSERVER_ENV, lang: 'text' },
            { title: 'طبّق الـ migrations', body: 'أسهل طريقة إن التطبيق يطبّقها وهو بيبدأ:', code: MIGRATE_ON_START, lang: 'csharp' },
          ],
        },
        {
          title: 'Postgres على Neon', when: 'لو الـ API على Render، أو عايز قاعدة بيانات منفصلة ببلاش.',
          steps: [
            { title: 'اعمل مشروع على Neon', body: 'من neon.tech اعمل Project وانسخ الـ connection string (بيبدأ بـ Host= أو postgresql://).' },
            { title: 'ضيف provider بتاع Postgres', body: 'في مشروع الـ API:', code: NPGSQL_PACKAGE, lang: 'bash' },
            { title: 'بدّل الـ provider في الإنتاج', body: 'في Program.cs، SQL Server على جهازك وPostgres على الموقع الحي:', code: PROVIDER_SWITCH, lang: 'csharp' },
            { title: 'appsettings.Production.json', body: 'إعدادات الإنتاج من غير أسرار؛ الـ connection string الحقيقي في متغير بيئة:', code: APPSETTINGS_PROD, lang: 'json' },
            { title: 'migrations خاصة بـ Postgres', body: 'الـ migrations بتاعة SQL Server مش هتشتغل على Postgres، فاعمل مجموعة جديدة ليه:', code: POSTGRES_MIGRATION, lang: 'bash' },
          ],
        },
      ],
    },
    {
      id: 'frontend', title: 'ثالثًا: واجهة Angular على Cloudflare Pages',
      lead: 'الواجهة ملفات ثابتة، وCloudflare Pages بينشرها ببلاش من GitHub مع كل push. المهم إن عنوان الـ API يختلف بين جهازك والموقع الحي.',
      options: [
        {
          title: 'Cloudflare Pages', when: 'لأي تطبيق Angular.',
          steps: [
            { title: 'عنوان الـ API لكل بيئة', body: 'ملفين environment، واحد لجهازك وواحد للموقع الحي، واستخدم environment.apiBaseUrl في الخدمات:', code: ENVIRONMENTS, lang: 'typescript' },
            { title: 'بدّل الملف وقت البناء', body: 'في angular.json جوه configurations:', code: FILE_REPLACEMENTS, lang: 'json' },
            { title: 'جرّب البناء على جهازك', body: 'لازم يخلص من غير أخطاء:', code: NG_BUILD, lang: 'bash' },
            { title: 'اربط المستودع', body: 'في dash.cloudflare.com افتح Workers & Pages ثم Create ثم Pages، واربط المستودع. Build command هو npx ng build، وBuild output هو dist/<اسم-المشروع>/browser.' },
            { title: 'الصفحات الداخلية', body: 'عشان لينك زي /products/5 يفتح مباشرة، ضيف ملف _redirects جوه public (أو src) فيه السطر ده:', code: REDIRECTS, lang: 'text' },
          ],
        },
      ],
    },
  ],
  troubleshooting: [
    { title: 'خطأ CORS في الـ Console', body: 'الـ API لازم يسمح لعنوان الواجهة بالظبط (من غير / في الآخر). ضيفه في Cors:Origins وفعّل السياسة قبل MapControllers:', code: CORS, lang: 'csharp' },
    { title: 'الجداول مش موجودة على الاستضافة', body: 'الـ migrations ما اتطبقتش. اتأكد إن db.Database.Migrate() بيشتغل وقت البدء، وإن الـ connection string في متغير البيئة صح، وإن migrations بتاعة نفس الـ provider.' },
    { title: 'خطأ 500 أول ما الموقع يقوم', body: 'غالبًا إعداد ناقص أو exception وقت البدء. شغّل سجل stdout مؤقتًا في web.config، واقرا السجل، وبعدين اقفله. واتأكد إن ASPNETCORE_ENVIRONMENT مظبوط. على الخطط المجانية أول طلب بعد النوم بيبقى بطيء، ده مش خطأ.', code: STDOUT_LOG, lang: 'text' },
  ],
  finish: 'لما الاتنين يشتغلوا، حطّ رابط الواجهة في خانة «رابط حي» في صفحة المشروع واضغط «افحص الرابط»، وعلّم البنود التلاتة الجديدة في قائمة التحقق.',
};

export const DEPLOY_EN: DeployContent = {
  lead: 'An employer opens your project on a phone before reading the code. This guide gets you a free live link for your project: the API, the database and the Angular app.',
  before: [
    'The project runs on your machine without errors, and the tests pass.',
    'The code is on GitHub, with no passwords or connection strings in the repository.',
    'Keep every secret in environment variables on the host, not in appsettings.json.',
  ],
  sections: [
    {
      id: 'api', title: '1. The ASP.NET Core API',
      lead: 'Pick one host. MonsterASP is easiest with SQL Server; Render suits you if you want Docker.',
      options: [
        {
          title: 'Free ASP.NET hosting on MonsterASP', when: 'Easiest for beginners, with a free SQL Server on the same host.',
          steps: [
            { title: 'Create an account and a site', body: 'Sign up at monsterasp.net and create a Website; you get an address like my-api.runasp.net.' },
            { title: 'Build the publish files', body: 'In the API project folder run:', code: PUBLISH, lang: 'bash' },
            { title: 'Upload', body: 'Download the Publish Profile from the panel and use it from Visual Studio (Publish, Import Profile), or upload the publish folder over FTP.' },
            { title: 'Try it', body: 'Open https://my-api.runasp.net/swagger or any simple endpoint; it must answer.' },
          ],
        },
        {
          title: 'Render with a Dockerfile', when: 'If you want to learn Docker, or your project does not use SQL Server.',
          steps: [
            { title: 'Add a Dockerfile', body: 'At the repository root; replace MyApi with your project name:', code: DOCKERFILE, lang: 'dockerfile' },
            { title: 'Create a Web Service', body: 'On render.com choose New, Web Service, connect the repository and pick Docker. Render rebuilds on every push.' },
            { title: 'Add environment variables', body: 'Under Environment add ConnectionStrings__Default and ASPNETCORE_ENVIRONMENT=Production.' },
            { title: 'Expect a slow first start', body: 'The free plan sleeps when idle, so the first request after a nap takes about a minute. That is normal.' },
          ],
        },
      ],
    },
    {
      id: 'database', title: '2. The database',
      lead: 'The API needs an online database. Keep the connection string in an environment variable named ConnectionStrings__Default.',
      options: [
        {
          title: 'Free SQL Server on the same host', when: 'When the API is on MonsterASP and the project already uses SQL Server.',
          steps: [
            { title: 'Create a database', body: 'In the MonsterASP panel open Databases, create an MSSQL database and copy its connection details.' },
            { title: 'Set the connection string', body: 'In the site settings on the host, never in the repository:', code: SQLSERVER_ENV, lang: 'text' },
            { title: 'Apply the migrations', body: 'The simplest way is to apply them when the app starts:', code: MIGRATE_ON_START, lang: 'csharp' },
          ],
        },
        {
          title: 'Postgres on Neon', when: 'When the API is on Render, or you want a separate free database.',
          steps: [
            { title: 'Create a Neon project', body: 'On neon.tech create a Project and copy its connection string (starting with Host= or postgresql://).' },
            { title: 'Add the Postgres provider', body: 'In the API project:', code: NPGSQL_PACKAGE, lang: 'bash' },
            { title: 'Switch the provider in production', body: 'In Program.cs: SQL Server on your machine, Postgres on the live site:', code: PROVIDER_SWITCH, lang: 'csharp' },
            { title: 'appsettings.Production.json', body: 'Production settings without secrets; the real connection string lives in an environment variable:', code: APPSETTINGS_PROD, lang: 'json' },
            { title: 'Postgres migrations', body: 'SQL Server migrations do not run on Postgres, so create a set for it:', code: POSTGRES_MIGRATION, lang: 'bash' },
          ],
        },
      ],
    },
    {
      id: 'frontend', title: '3. Angular on Cloudflare Pages',
      lead: 'The app is static files; Cloudflare Pages publishes them for free from GitHub on every push. The API address differs between your machine and the live site.',
      options: [
        {
          title: 'Cloudflare Pages', when: 'For any Angular app.',
          steps: [
            { title: 'An API address per environment', body: 'Two environment files, one for your machine and one for the live site; use environment.apiBaseUrl in your services:', code: ENVIRONMENTS, lang: 'typescript' },
            { title: 'Swap the file at build time', body: 'In angular.json, under configurations:', code: FILE_REPLACEMENTS, lang: 'json' },
            { title: 'Build on your machine first', body: 'It must finish without errors:', code: NG_BUILD, lang: 'bash' },
            { title: 'Connect the repository', body: 'In dash.cloudflare.com open Workers & Pages, Create, Pages, and connect the repository. Build command: npx ng build. Build output: dist/<project-name>/browser.' },
            { title: 'Inner pages', body: 'So a link like /products/5 opens directly, add a _redirects file in public (or src) with this line:', code: REDIRECTS, lang: 'text' },
          ],
        },
      ],
    },
  ],
  troubleshooting: [
    { title: 'A CORS error in the console', body: 'The API must allow the app’s exact address (no trailing /). Add it to Cors:Origins and enable the policy before MapControllers:', code: CORS, lang: 'csharp' },
    { title: 'Tables missing on the host', body: 'The migrations were not applied. Make sure db.Database.Migrate() runs at start-up, the connection string variable is right, and the migrations are for the same provider.' },
    { title: 'A 500 right after start', body: 'Usually a missing setting or an exception at start-up. Turn on the stdout log in web.config for a moment, read it, then turn it off, and check ASPNETCORE_ENVIRONMENT. On free plans the first request after a nap is slow; that is not an error.', code: STDOUT_LOG, lang: 'text' },
  ],
  finish: 'Once both run, put the app’s address in the “Live link” field on the project page, press “Check the link”, and tick the three new checklist items.',
};
