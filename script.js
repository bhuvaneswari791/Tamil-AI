const STORAGE_KEYS = {
  users: "tamil_ai_users",
  session: "tamil_ai_current_user",
  theme: "tamil_ai_theme"
};

const DEFAULT_API_KEY = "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";
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_MODEL = "openai/gpt-4o-mini";

const state = {
  currentUser: null
};

const authSection = document.getElementById("authSection");
const chatSection = document.getElementById("chatSection");
const authMessage = document.getElementById("authMessage");
const currentUsername = document.getElementById("currentUsername");
const chatMessages = document.getElementById("chatMessages");
const chatInput = document.getElementById("chatInput");
const themeToggle = document.getElementById("themeToggle");
const openSidebarBtn = document.getElementById("openSidebarBtn");
const closeSidebarBtn = document.getElementById("closeSidebarBtn");
const sidebarOverlay = document.getElementById("sidebarOverlay");

document.addEventListener("DOMContentLoaded", initializeApp);

function initializeApp() {
  seedUsers();
  seedApiKey();
  bindEvents();
  applyTheme(loadTheme());

  const savedUser = localStorage.getItem(STORAGE_KEYS.session);
  if (savedUser && findUser(savedUser)) {
    loginUser(savedUser);
  } else {
    showAuthView("login");
  }
}

function bindEvents() {
  document.querySelectorAll("[data-auth-view]").forEach((button) => {
    button.addEventListener("click", () => showAuthView(button.dataset.authView, false));
  });

  document.getElementById("loginForm").addEventListener("submit", handleLogin);
  document.getElementById("registerForm").addEventListener("submit", handleRegister);
  document.getElementById("forgotForm").addEventListener("submit", handleForgotPassword);
  document.getElementById("chatForm").addEventListener("submit", handleSendMessage);
  document.getElementById("clearChatBtn").addEventListener("click", clearChatHistory);
  document.getElementById("logoutBtn").addEventListener("click", logoutUser);
  themeToggle.addEventListener("click", toggleTheme);
  openSidebarBtn.addEventListener("click", openSidebar);
  closeSidebarBtn.addEventListener("click", closeSidebar);
  sidebarOverlay.addEventListener("click", closeSidebar);

  window.addEventListener("resize", () => {
    if (window.innerWidth > 900) {
      closeSidebar();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeSidebar();
    }
  });

  chatInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSendMessage(event);
    }
  });
}

function seedUsers() {
  const existingUsers = loadUsers();
  if (existingUsers.length) {
    return;
  }

  const sampleUsers = [
    { username: "demo", password: "demo123" },
    { username: "tamiluser", password: "12345" }
  ];
  saveUsers(sampleUsers);
}

function seedApiKey() {
  if (!localStorage.getItem(getApiStorageKey("global_default"))) {
    localStorage.setItem(getApiStorageKey("global_default"), DEFAULT_API_KEY);
  }
}

function showAuthView(viewName, preserveStatus = false) {
  document.querySelectorAll(".tab-btn").forEach((button) => {
    button.classList.toggle("active", button.dataset.authView === viewName);
  });

  document.querySelectorAll(".auth-form").forEach((form) => {
    form.classList.toggle("active", form.id === `${viewName}Form`);
  });

  if (!preserveStatus) {
    setStatus(authMessage, "");
  }
}

function handleRegister(event) {
  event.preventDefault();
  const username = document.getElementById("registerUsername").value.trim();
  const password = document.getElementById("registerPassword").value.trim();

  if (!username || !password) {
    setStatus(authMessage, "புதிய கணக்கிற்கு username மற்றும் password தேவை.", "error");
    return;
  }

  if (findUser(username)) {
    setStatus(authMessage, "இந்த username ஏற்கனவே உள்ளது.", "error");
    return;
  }

  const users = loadUsers();
  users.push({ username, password });
  saveUsers(users);
  event.target.reset();
  showAuthView("login", true);
  setStatus(authMessage, "கணக்கு வெற்றிகரமாக உருவாக்கப்பட்டது. இப்போது login செய்யலாம்.", "success");
  document.getElementById("loginUsername").value = username;
}

function handleLogin(event) {
  event.preventDefault();
  const username = document.getElementById("loginUsername").value.trim();
  const password = document.getElementById("loginPassword").value.trim();
  const user = findUser(username);

  if (!user || user.password !== password) {
    setStatus(authMessage, "தவறான username அல்லது password.", "error");
    return;
  }

  event.target.reset();
  loginUser(username);
}

function handleForgotPassword(event) {
  event.preventDefault();
  const username = document.getElementById("forgotUsername").value.trim();
  const newPassword = document.getElementById("forgotPassword").value.trim();
  const users = loadUsers();
  const userIndex = users.findIndex((user) => user.username === username);

  if (!username || !newPassword) {
    setStatus(authMessage, "Username மற்றும் புதிய password இரண்டும் தேவை.", "error");
    return;
  }

  if (userIndex === -1) {
    setStatus(authMessage, "அந்த username இல்லை. மீண்டும் சரிபார்க்கவும்.", "error");
    return;
  }

  users[userIndex].password = newPassword;
  saveUsers(users);
  event.target.reset();
  showAuthView("login", true);
  setStatus(authMessage, "Password வெற்றிகரமாக மாற்றப்பட்டது. இப்போது login செய்யலாம்.", "success");
  document.getElementById("loginUsername").value = username;
}

function loginUser(username) {
  state.currentUser = username;
  localStorage.setItem(STORAGE_KEYS.session, username);
  currentUsername.textContent = username;
  authSection.classList.remove("active");
  chatSection.classList.add("active");
  authSection.style.display = "none";
  chatSection.style.display = "block";
  renderChatHistory();
  ensureWelcomeMessage();
  setStatus(authMessage, "");
  closeSidebar();
  chatInput.focus();
}

function logoutUser() {
  state.currentUser = null;
  localStorage.removeItem(STORAGE_KEYS.session);
  chatSection.classList.remove("active");
  authSection.classList.add("active");
  chatSection.style.display = "none";
  authSection.style.display = "block";
  chatMessages.innerHTML = "";
  showAuthView("login", false);
  closeSidebar();
}

async function handleSendMessage(event) {
  if (event) {
    event.preventDefault();
  }

  const text = chatInput.value.trim();
  if (!text || !state.currentUser) {
    return;
  }

  const userMessage = createMessage("user", text);
  appendMessage(userMessage, true);
  chatInput.value = "";

  const typingMessage = createMessage("bot", "சற்று காத்திருக்கவும்...");
  appendMessage(typingMessage, false, true);

  const reply = await generateTamilReply(text);
  removeTypingMessage();

  const botMessage = createMessage("bot", reply);
  appendMessage(botMessage, true);
}

async function generateTamilReply(userInput) {
  const apiKey = getCurrentApiKey();

  if (apiKey) {
    try {
      const reply = await fetchTamilReplyFromApi(userInput, apiKey);
      if (reply) {
        return reply;
      }
    } catch (error) {
      console.error("API error:", error);
    }
  }

  return getFallbackTamilReply(userInput);
}

async function fetchTamilReplyFromApi(userInput, apiKey) {
  const response = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": window.location.href,
      "X-Title": "Tamil AI Chatbot"
    },
    body: JSON.stringify({
      model: OPENROUTER_MODEL,
      messages: [
        {
          role: "system",
          content: "You are a helpful assistant. Understand the user input in any language, but reply only in Tamil. Never answer in English or any other language."
        },
        {
          role: "user",
          content: userInput
        }
      ]
    })
  });

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content?.trim() || "";
}

function getFallbackTamilReply(userInput) {
  const normalized = userInput.trim().toLowerCase();

  if (matchesAny(normalized, ["hello", "hi", "hey", "vanakkam", "வணக்கம்", "namaste"])) {
    return "வணக்கம்! எப்படி உதவலாம்?";
  }

  if (matchesAny(normalized, ["how are you", "how r u", "நீங்கள் எப்படி", "எப்படி இருக்கிறீர்கள்", "kaise ho"])) {
    return "நான் நன்றாக இருக்கிறேன்! நீங்கள் எப்படி இருக்கிறீர்கள்?";
  }

  if (matchesAny(normalized, ["what is your name", "who are you", "உங்கள் பெயர்", "நீங்கள் யார்"])) {
    return "நான் உங்கள் Tamil chatbot உதவியாளர். உங்களுக்கு தேவையானதை தமிழில் சொல்ல முயற்சிப்பேன்.";
  }

  if (matchesAny(normalized, ["thank you", "thanks", "நன்றி", "shukriya"])) {
    return "நன்றி! இன்னும் ஏதேனும் கேள்வி இருந்தால் கேளுங்கள்.";
  }

  if (matchesAny(normalized, ["bye", "goodbye", "பை", "பிரியாவிடை"])) {
    return "பிரியாவிடை! மீண்டும் வருக.";
  }

  if (matchesAny(normalized, ["help", "உதவி", "madad"])) {
    return "நிச்சயமாக உதவுகிறேன். உங்கள் கேள்வியை எந்த மொழியிலும் எழுதுங்கள், நான் தமிழில் பதிலளிப்பேன்.";
  }

  return "உங்கள் செய்தியை புரிந்துகொண்டேன். இதற்கு தமிழில் உதவ முயற்சிக்கிறேன். தயவுசெய்து இன்னும் கொஞ்சம் விவரமாக எழுதுங்கள்.";
}

function matchesAny(text, patterns) {
  return patterns.some((pattern) => text.includes(pattern));
}

function createMessage(sender, text) {
  return {
    sender,
    text,
    timestamp: new Date().toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit"
    })
  };
}

function appendMessage(message, persist = false, isTyping = false) {
  const messageEl = document.createElement("article");
  messageEl.className = `message ${message.sender}`;
  if (isTyping) {
    messageEl.dataset.typing = "true";
  }

  messageEl.innerHTML = `
    <div class="message-meta">
      <span>${message.sender === "user" ? "You" : "Bot"}</span>
      <span>${message.timestamp}</span>
    </div>
    <p class="message-text"></p>
  `;
  messageEl.querySelector(".message-text").textContent = message.text;

  chatMessages.appendChild(messageEl);
  chatMessages.scrollTop = chatMessages.scrollHeight;

  if (persist && state.currentUser) {
    const history = getChatHistory(state.currentUser);
    history.push(message);
    saveChatHistory(state.currentUser, history);
  }
}

function removeTypingMessage() {
  const typingNode = chatMessages.querySelector("[data-typing='true']");
  if (typingNode) {
    typingNode.remove();
  }
}

function renderChatHistory() {
  chatMessages.innerHTML = "";
  const history = getChatHistory(state.currentUser);
  history.forEach((message) => appendMessage(message, false));
}

function ensureWelcomeMessage() {
  const history = getChatHistory(state.currentUser);
  if (history.length > 0) {
    return;
  }

  const welcomeMessage = createMessage(
    "bot",
    "வணக்கம்! நீங்கள் எந்த மொழியிலும் எழுதலாம். நான் தமிழில் மட்டும் பதிலளிப்பேன்."
  );
  appendMessage(welcomeMessage, true);
}

function clearChatHistory() {
  if (!state.currentUser) {
    return;
  }

  localStorage.removeItem(getHistoryStorageKey(state.currentUser));
  renderChatHistory();
  ensureWelcomeMessage();
  closeSidebar();
}

function loadUsers() {
  return JSON.parse(localStorage.getItem(STORAGE_KEYS.users) || "[]");
}

function saveUsers(users) {
  localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(users));
}

function findUser(username) {
  return loadUsers().find((user) => user.username === username);
}

function getChatHistory(username) {
  return JSON.parse(localStorage.getItem(getHistoryStorageKey(username)) || "[]");
}

function saveChatHistory(username, history) {
  localStorage.setItem(getHistoryStorageKey(username), JSON.stringify(history));
}

function getHistoryStorageKey(username) {
  return `tamil_ai_history_${username}`;
}

function getApiStorageKey(username) {
  return `tamil_ai_api_key_${username}`;
}

function getCurrentApiKey() {
  if (!state.currentUser) {
    return "";
  }

  return (
    localStorage.getItem(getApiStorageKey(state.currentUser)) ||
    localStorage.getItem(getApiStorageKey("global_default")) ||
    ""
  );
}

function setStatus(element, message, type = "") {
  element.textContent = message;
  element.className = element.id === "authMessage" ? "status-message" : "helper-text";
  if (type) {
    element.classList.add(type);
  }
}

function loadTheme() {
  return localStorage.getItem(STORAGE_KEYS.theme) || "light";
}

function toggleTheme() {
  const nextTheme = document.body.classList.contains("dark") ? "light" : "dark";
  applyTheme(nextTheme);
  closeSidebar();
}

function applyTheme(theme) {
  document.body.classList.toggle("dark", theme === "dark");
  localStorage.setItem(STORAGE_KEYS.theme, theme);
  themeToggle.textContent = theme === "dark" ? "Light Mode" : "Dark Mode";
}

function openSidebar() {
  document.body.classList.add("sidebar-open");
}

function closeSidebar() {
  document.body.classList.remove("sidebar-open");
}
