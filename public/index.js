// --- 1. SAME-ORIGIN BACKEND CONFIGURATION ---
const GEMINI_WORKER_URL = "/api/ai";
const SUPABASE_URL = window.location.origin + "/api/chat";
const SUPABASE_ANON_KEY = "sb_publishable__vegNpNRncUu9LiR1dSd5w_3NGA6cyv";

// --- 2. TAB NAVIGATION & CLOAKING ---
function switchTab(e, tabName) {
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
  document.getElementById(`tab-${tabName}`).classList.add("active");
  e.currentTarget.classList.add("active");
}

function cloakTab() {
  document.title = "Google Docs";
  let link = document.querySelector("link[rel~='icon']") || document.createElement("link");
  link.rel = "icon";
  link.href = "https://gstatic.com";
  document.head.appendChild(link);
}

function openAboutBlank() {
  const win = window.open("about:blank", "_blank");
  const iframe = win.document.createElement("iframe");
  iframe.style = "position:fixed;inset:0;width:100%;height:100%;border:none;";
  iframe.src = window.location.href;
  win.document.body.appendChild(iframe);
}

// --- 3. GAMES LOADER ---
let allGames = [];
fetch("games.json")
  .then(res => res.json())
  .then(data => {
    allGames = data;
    renderGames(allGames);
  });

function renderGames(list) {
  const grid = document.getElementById("games-grid");
  grid.innerHTML = list.map(g => `
    <div class="card" onclick="launchGame('${g.title}', '${g.url}')">
      <h3>${g.title}</h3>
      <span>${g.tag}</span>
    </div>
  `).join("");
}

function filterGames() {
  const q = document.getElementById("game-search").value.toLowerCase();
  renderGames(allGames.filter(g => g.title.toLowerCase().includes(q)));
}

function launchGame(title, url) {
  document.getElementById("overlay-title").innerText = title;
  document.getElementById("game-iframe").src = url;
  document.getElementById("game-overlay").classList.remove("hidden");
}

function closeGame() {
  document.getElementById("game-iframe").src = "";
  document.getElementById("game-overlay").classList.add("hidden");
}

function toggleFullscreen() {
  document.getElementById("game-iframe").requestFullscreen();
}

// --- 4. STATIC ULTRAVIOLET + BARE-MUX PROXY (LOCAL LIBS) ---
const connection = new BareMux.BareMuxConnection("/libs/bare-mux-worker.js");

document.getElementById("uv-form").addEventListener("submit", async (e) => {
  e.preventDefault();

  if ("serviceWorker" in navigator) {
    await navigator.serviceWorker.register("/sw.js", { scope: __uv$config.prefix });
  }

  const wispUrl = "wss://wisp.mercurywork.shop/";
  const epoxyUrl = "/libs/epoxy.mjs";
  if ((await connection.getTransport()) !== epoxyUrl) {
    await connection.setTransport(epoxyUrl, [{ wisp: wispUrl }]);
  }

  const input = document.getElementById("uv-address").value.trim();
  const searchEngine = document.getElementById("uv-search-engine").value;
  const url = typeof search === "function"
    ? search(input, searchEngine)
    : (input.includes(".") && !input.includes(" ")
        ? (input.startsWith("http") ? input : "https://" + input)
        : "https://google.com" + encodeURIComponent(input));

  const frame = document.getElementById("uv-frame");
  frame.classList.remove("hidden");
  frame.src = __uv$config.prefix + __uv$config.encodeUrl(url);
});

// --- 5. GEMINI AI CHAT (SAME-ORIGIN /api/ai) ---
let aiHistory = [];
document.getElementById("ai-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = document.getElementById("ai-input");
  const text = input.value.trim();
  if (!text) return;

  input.value = "";
  appendAIMsg("You", text);
  aiHistory.push({ role: "user", content: text });

  try {
    const res = await fetch(GEMINI_WORKER_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: aiHistory })
    });
    const data = await res.json();
    const reply = data.reply || data.error || "Error reaching Gemini.";
    aiHistory.push({ role: "assistant", content: reply });
    appendAIMsg("Gemini AI", reply);
  } catch (err) {
    appendAIMsg("System", "Connection error: " + err.message);
  }
});

function appendAIMsg(sender, text) {
  const feed = document.getElementById("ai-messages");
  feed.innerHTML += `<div class="msg"><strong>${sender}</strong>${text}</div>`;
  feed.scrollTop = feed.scrollHeight;
}

function clearAI() {
  aiHistory = [];
  document.getElementById("ai-messages").innerHTML = "";
}

// --- 6. DISCORD-STYLE REALTIME CHAT (SAME-ORIGIN /api/chat) ---
const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
let currentChannel = "general";

const savedUser = localStorage.getItem("studyhub_user") || "Student_" + Math.floor(Math.random() * 999);
document.getElementById("chat-username").value = savedUser;

function saveUsername() {
  localStorage.setItem("studyhub_user", document.getElementById("chat-username").value);
}

async function switchChannel(e, channel) {
  currentChannel = channel;
  document.getElementById("current-channel-title").innerText = `# ${channel}`;
  document.getElementById("discord-input").placeholder = `Message #${channel}...`;
  document.querySelectorAll(".channel-btn").forEach(b => b.classList.remove("active"));
  e.currentTarget.classList.add("active");
  loadChannelMessages();
}

async function loadChannelMessages() {
  const feed = document.getElementById("discord-messages");
  feed.innerHTML = "";
  const { data } = await db.from("messages").select("*").eq("channel", currentChannel).order("created_at", { ascending: true }).limit(50);
  if (data) data.forEach(renderDiscordMsg);
}

function renderDiscordMsg(msg) {
  if (msg.channel !== currentChannel) return;
  const feed = document.getElementById("discord-messages");
  feed.innerHTML += `<div class="msg"><strong>${msg.username}</strong>${msg.content}</div>`;
  feed.scrollTop = feed.scrollHeight;
}

document.getElementById("discord-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = document.getElementById("discord-input");
  const content = input.value.trim();
  if (!content) return;
  input.value = "";

  await db.from("messages").insert([{
    channel: currentChannel,
    username: document.getElementById("chat-username").value || "Anonymous",
    content: content
  }]);
});

db.channel("public:messages")
  .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, payload => {
    renderDiscordMsg(payload.new);
  })
  .subscribe();

loadChannelMessages();
