/**
 * The tools people say they built with. Naming one of these shows its icon.
 * Anything else is just as welcome, and shows a plain mark.
 *
 * One per line: icon | name | other ways people type it. The icon is a file in
 * public/tools, or empty when there isn't a free one. To add a tool, add a line and run scripts/tool-icons.ts.
 */
const LIST = `
javascript|JavaScript|js,ecmascript,vanilla js
typescript|TypeScript|ts
python|Python|py
php|PHP|
java|Java|
kotlin|Kotlin|
swift|Swift|
dart|Dart|
go|Go|golang
rust|Rust|
ruby|Ruby|
csharp|C#|csharp,c sharp
dotnet|.NET|dotnet,asp.net,asp.net core
blazor|Blazor|
cplusplus|C++|cpp
c|C|
elixir|Elixir|
erlang|Erlang|
scala|Scala|
clojure|Clojure|
haskell|Haskell|
gleam|Gleam|
zig|Zig|
lua|Lua|
r|R|
julia|Julia|
perl|Perl|
gnubash|Bash|shell
html5|HTML|html5
css|CSS|css3
sass|Sass|scss
webassembly|WebAssembly|wasm
markdown|Markdown|mdx
graphql|GraphQL|
react|React|reactjs,react.js,react native
nextdotjs|Next.js|nextjs,next
remix|Remix|
reactrouter|React Router|
tanstack|TanStack|tanstack start,tanstack router
reactquery|React Query|tanstack query
vuedotjs|Vue|vuejs,vue.js
nuxt|Nuxt|nuxtjs,nuxt.js
svelte|Svelte|sveltekit
angular|Angular|angularjs
astro|Astro|
solid|Solid|solidjs,solid.js
qwik|Qwik|
preact|Preact|
alpinedotjs|Alpine.js|alpine,alpinejs
htmx|htmx|
jquery|jQuery|
emberdotjs|Ember|emberjs
lit|Lit|
gatsby|Gatsby|
eleventy|Eleventy|11ty
hugo|Hugo|
jekyll|Jekyll|
docusaurus|Docusaurus|
vite|Vite|vitejs
webpack|webpack|
turborepo|Turborepo|
nx|Nx|
esbuild|esbuild|
rollupdotjs|Rollup|
rolldown|Rolldown|
babel|Babel|
npm|npm|
pnpm|pnpm|
yarn|Yarn|
bun|Bun|
deno|Deno|
nodedotjs|Node.js|node,nodejs
express|Express|expressjs,express.js
fastify|Fastify|
hono|Hono|
nestjs|NestJS|nest,nest.js
koa|Koa|
trpc|tRPC|
socketdotio|Socket.IO|socketio
adonisjs|AdonisJS|adonis
strapi|Strapi|
laravel|Laravel|
livewire|Livewire|
|Filament|
symfony|Symfony|
codeigniter|CodeIgniter|
wordpress|WordPress|wp
|WooCommerce|woo
elementor|Elementor|
drupal|Drupal|
joomla|Joomla|
ghost|Ghost|
django|Django|
flask|Flask|
fastapi|FastAPI|
streamlit|Streamlit|
gradio|Gradio|
pandas|pandas|
numpy|NumPy|
jupyter|Jupyter|
pytorch|PyTorch|
tensorflow|TensorFlow|
scikitlearn|scikit-learn|sklearn
opencv|OpenCV|
celery|Celery|
rubyonrails|Ruby on Rails|rails,ror
springboot|Spring Boot|
spring|Spring|
phoenixframework|Phoenix|phoenix framework,liveview
flutter|Flutter|
expo|Expo|
ionic|Ionic|
capacitor|Capacitor|
android|Android|
ios|iOS|
electron|Electron|electronjs
tauri|Tauri|
pwa|PWA|progressive web app
tailwindcss|Tailwind CSS|tailwind
shadcnui|shadcn/ui|shadcn,shadcn ui
radixui|Radix UI|radix
daisyui|daisyUI|daisy
bootstrap|Bootstrap|
mui|MUI|material ui,material-ui
chakraui|Chakra UI|chakra
antdesign|Ant Design|antd
mantine|Mantine|
headlessui|Headless UI|
framer|Framer|framer motion,motion
greensock|GSAP|greensock
threedotjs|Three.js|threejs,three
d3|D3|d3.js,d3js
chartdotjs|Chart.js|chartjs
leaflet|Leaflet|leafletjs
mapbox|Mapbox|
maplibre|MapLibre|
googlemaps|Google Maps|
openstreetmap|OpenStreetMap|osm
storybook|Storybook|
figma|Figma|
sketch|Sketch|
|Canva|
blender|Blender|
unity|Unity|
unrealengine|Unreal Engine|unreal
godotengine|Godot|
|Phaser|
postgresql|PostgreSQL|postgres,psql
mysql|MySQL|
mariadb|MariaDB|
sqlite|SQLite|
mongodb|MongoDB|mongo
redis|Redis|
supabase|Supabase|
firebase|Firebase|firestore
appwrite|Appwrite|
pocketbase|PocketBase|
convex|Convex|
neon|Neon|neon postgres
planetscale|PlanetScale|
turso|Turso|libsql
upstash|Upstash|
cockroachlabs|CockroachDB|
clickhouse|ClickHouse|
duckdb|DuckDB|
elasticsearch|Elasticsearch|elastic
meilisearch|Meilisearch|
algolia|Algolia|
neo4j|Neo4j|
prisma|Prisma|
drizzle|Drizzle|drizzle orm
sanity|Sanity|
contentful|Contentful|
payloadcms|Payload|payload cms
directus|Directus|
hasura|Hasura|
airtable|Airtable|
notion|Notion|
googlesheets|Google Sheets|
apachekafka|Kafka|apache kafka
rabbitmq|RabbitMQ|
cloudflare|Cloudflare|cloudflare pages
cloudflare|Cloudflare D1|d1
cloudflare|Cloudflare R2|r2
cloudflareworkers|Cloudflare Workers|workers
vercel|Vercel|
netlify|Netlify|
railway|Railway|
render|Render|
flydotio|Fly.io|fly
heroku|Heroku|
digitalocean|DigitalOcean|
hetzner|Hetzner|
aws|AWS|amazon web services,ec2,s3,aws lambda
azure|Azure|microsoft azure
googlecloud|Google Cloud|gcp,google cloud platform
vultr|Vultr|
github|GitHub Pages|
docker|Docker|
kubernetes|Kubernetes|k8s
terraform|Terraform|
nginx|NGINX|
caddy|Caddy|
linux|Linux|
ubuntu|Ubuntu|
raspberrypi|Raspberry Pi|
arduino|Arduino|
git|Git|
github|GitHub|
githubactions|GitHub Actions|
gitlab|GitLab|
jenkins|Jenkins|
postman|Postman|
vitest|Vitest|
jest|Jest|
playwright|Playwright|
cypress|Cypress|
selenium|Selenium|
eslint|ESLint|
biome|Biome|
zod|Zod|
reacthookform|React Hook Form|
redux|Redux|
auth0|Auth0|
clerk|Clerk|
betterauth|Better Auth|better-auth
okta|Okta|
stripe|Stripe|
paypal|PayPal|
shopify|Shopify|
lemonsqueezy|Lemon Squeezy|
paddle|Paddle|
resend|Resend|
mailgun|Mailgun|
mailchimp|Mailchimp|
brevo|Brevo|
twilio|Twilio|
whatsapp|WhatsApp|whatsapp business
telegram|Telegram|
discord|Discord|
slack|Slack|
sentry|Sentry|
posthog|PostHog|
googleanalytics|Google Analytics|ga4
plausibleanalytics|Plausible|
umami|Umami|
grafana|Grafana|
datadog|Datadog|
claude|Claude|claude ai,claude opus,claude sonnet
claudecode|Claude Code|
anthropic|Anthropic|anthropic api
openai|OpenAI|chatgpt,gpt,gpt-4,gpt-5,gpt,openai api
codex|Codex|openai codex
googlegemini|Gemini|google gemini
aistudio|Google AI Studio|ai studio
antigravity|Antigravity|google antigravity
githubcopilot|GitHub Copilot|copilot
cursor|Cursor|
windsurf|Windsurf|codeium
lovable|Lovable|
v0|v0|v0.dev
|Bolt|bolt.new
replit|Replit|
devin|Devin|
cline|Cline|
kiro|Kiro|
opencode|OpenCode|
|Base44|
mistralai|Mistral|mistral ai
meta|Meta|
metaai|Llama|llama 3,meta llama
ollama|Ollama|
deepseek|DeepSeek|
qwen|Qwen|
perplexity|Perplexity|
grok|Grok|xai
groq|Groq|
huggingface|Hugging Face|huggingface
replicate|Replicate|
openrouter|OpenRouter|
elevenlabs|ElevenLabs|
midjourney|Midjourney|
langchain|LangChain|
langgraph|LangGraph|
llamaindex|LlamaIndex|
crewai|CrewAI|
modelcontextprotocol|MCP|model context protocol
livekit|LiveKit|
n8n|n8n|
zapier|Zapier|
make|Make|make.com,integromat
webflow|Webflow|
wix|Wix|
squarespace|Squarespace|
|Bubble|bubble.io
retool|Retool|
googleappsscript|Apps Script|google apps script
vscode|VS Code|vscode,visual studio code
neovim|Neovim|nvim,vim
jetbrains|JetBrains|
zedindustries|Zed|
warp|Warp|
bitcoin|Bitcoin|
ethereum|Ethereum|
solidity|Solidity|
solana|Solana|
ffmpeg|FFmpeg|
puppeteer|Puppeteer|
|WorkOS|
`

export interface Tool {
  /** Empty when there's no picture: the first letter stands in. */
  icon: string
  name: string
}

/** Names compared without capitals, spaces or dots: "Next JS" is Next.js. */
const plain = (text: string) =>
  text.toLowerCase().replace(/[\s._/-]+/g, "") || text.toLowerCase()

const TOOLS = LIST.trim()
  .split("\n")
  .map((line) => {
    const [icon = "", name = "", others = ""] = line.split("|")
    const names = [name, ...others.split(",")].filter(Boolean).map(plain)
    return { icon, name, names }
  })

const byName = new Map<string, Tool>()
for (const { icon, name, names } of TOOLS) {
  for (const key of names) if (!byName.has(key)) byName.set(key, { icon, name })
}

export const TOOL_ICONS = TOOLS.map((tool) => tool.icon).filter(Boolean)

/** The tool someone means, or null when we have no icon for it. */
export function findTool(text: string): Tool | null {
  return byName.get(plain(text)) ?? null
}

/** Up to `limit` tools that fit what's been typed so far, best first. */
export function suggestTools(
  typed: string,
  taken: string[] = [],
  limit = 6
): Tool[] {
  const query = plain(typed.trim())
  if (!query) return []
  const used = new Set(taken.map((name) => findTool(name)?.name ?? name))
  const rank = (names: string[]) =>
    names.includes(query)
      ? 0
      : names[0]!.startsWith(query)
        ? 1
        : names.some((name) => name.startsWith(query))
          ? 2
          : names[0]!.includes(query)
            ? 3
            : 9
  return TOOLS.map((tool) => ({ tool, rank: rank(tool.names) }))
    .filter(({ tool, rank }) => rank < 9 && !used.has(tool.name))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map(({ tool: { icon, name } }) => ({ icon, name }))
}
