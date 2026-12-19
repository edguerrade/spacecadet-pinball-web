#include "pch.h"
#include "web_bridge.h"
#include "options.h"
#include "pb.h"
#include "fullscrn.h"
#include "winmain.h"
#include "high_score.h"
#include "translations.h"
#include "Sound.h"
#include "midi.h"

EM_JS(void, web_dispatch_js, (const char* name, const char* jsonDetail), {
	var detail = JSON.parse(UTF8ToString(jsonDetail));
	window.dispatchEvent(new CustomEvent('pinball:' + UTF8ToString(name), {detail: detail}));
});

// Writes settings and the high-score table to the .ini in MEMFS. Upstream only writes
// high scores in pb::uninit(), which never runs on the web (no orderly shutdown).
static void SaveSettingsAndScores()
{
	// Before pb::init() has read the saved table, writing would wipe it with an empty one.
	if (pb::MainTable)
		high_score::write();
	options::SaveAll();
}

static std::string JsonEscape(const char* text)
{
	std::string out;
	for (auto p = text; p && *p; ++p)
	{
		auto c = static_cast<unsigned char>(*p);
		if (c == '"' || c == '\\')
		{
			out += '\\';
			out += static_cast<char>(c);
		}
		else if (c < 0x20)
		{
			char buf[8];
			snprintf(buf, sizeof buf, "\\u%04x", c);
			out += buf;
		}
		else
			out += static_cast<char>(c);
	}
	return out;
}

void web::OnError(bool fatal, const char* title, const char* message)
{
	auto json = std::string("{\"fatal\":") + (fatal ? "true" : "false") + ",\"title\":\"" + JsonEscape(title) + "\",\"message\":\"" + JsonEscape(message) + "\"}";
	web_dispatch_js("error", json.c_str());
}

// Key setup from the web menu: the six gameplay keys (flippers, plunger, nudges),
// first (keyboard) column of the engine's own control bindings.
static const int WebKeyCount = 6;
static int CapturingKey = -1;
static GameInput CapturePrevious{};

static std::string KeysJson()
{
	std::string json = "[";
	for (int i = 0; i < WebKeyCount; i++)
	{
		if (i)
			json += ",";
		json += "\"" + JsonEscape(options::Options.Key[i].Inputs[0].GetShortInputDescription().c_str()) + "\"";
	}
	return json + "]";
}

static void FinishKeyCapture()
{
	auto binding = CapturingKey;
	CapturingKey = -1;
	auto& input = options::Options.Key[binding].Inputs[0];
	if (input == GameInput{InputTypes::Keyboard, SDLK_ESCAPE} || input.Type != InputTypes::Keyboard)
	{
		// Escape (or a mouse button) cancels.
		input = CapturePrevious;
	}
	else
	{
		// A key already used by another gameplay action: the two swap.
		for (int i = 0; i < WebKeyCount; i++)
			if (i != binding && options::Options.Key[i].Inputs[0] == input)
				options::Options.Key[i].Inputs[0] = CapturePrevious;
	}
	SaveSettingsAndScores();
	web_dispatch_js("sync", "{}");
	web_dispatch_js("keys", ("{\"keys\":" + KeysJson() + "}").c_str());
}

void web::OnFrame(WebGameState state)
{
	if (CapturingKey >= 0 && !options::WaitingForInput())
		FinishKeyCapture();

	static bool ready = false;
	static auto lastState = static_cast<WebGameState>(-1);
	if (!ready)
	{
		ready = true;
		web_dispatch_js("ready", "{}");
	}
	if (state != lastState)
	{
		if (state == WebGameState::GameOver && lastState == WebGameState::Playing)
		{
			// A game just ended: high scores may have changed.
			SaveSettingsAndScores();
			web_dispatch_js("sync", "{}");
		}
		lastState = state;
		auto json = "{\"state\":" + std::to_string(static_cast<int>(state)) + "}";
		web_dispatch_js("state", json.c_str());
	}
}

void web::OnDialog(bool open)
{
	static bool last = false;
	if (open == last)
		return;
	last = open;
	if (!open)
	{
		// A dialog closed: the high-score name may just have been entered (after game
		// over), or scores cleared, or options changed. Save and sync to IndexedDB.
		SaveSettingsAndScores();
		web_dispatch_js("sync", "{}");
	}
	web_dispatch_js("dialog", open ? "{\"open\":true}" : "{\"open\":false}");
}

void web::OnTextInput(bool active)
{
	static bool last = false;
	if (active == last)
		return;
	last = active;
	web_dispatch_js("textinput", active ? "{\"active\":true}" : "{\"active\":false}");
}

static float DevicePixelRatio = 1;
static float SafeTop = 0;

float web::PixelRatio()
{
	return DevicePixelRatio;
}

float web::SafeAreaTop()
{
	return SafeTop;
}

void web::OnLayout(float x, float y, float w, float h)
{
	static float last[4] = {-1, -1, -1, -1};
	if (last[0] == x && last[1] == y && last[2] == w && last[3] == h)
		return;
	last[0] = x, last[1] = y, last[2] = w, last[3] = h;
	auto r = DevicePixelRatio;
	char json[160];
	snprintf(json, sizeof json, "{\"board\":{\"x\":%.1f,\"y\":%.1f,\"w\":%.1f,\"h\":%.1f}}", x / r, y / r, w / r, h / r);
	web_dispatch_js("layout", json);
}

void web::OnTilt()
{
	web_dispatch_js("tilt", "{}");
}

void web::RequestRestart()
{
	SaveSettingsAndScores();
	web_dispatch_js("restart", "{}");
}

extern "C" {
EMSCRIPTEN_KEEPALIVE void web_save()
{
	SaveSettingsAndScores();
}

// Window size in CSS pixels, the device pixel ratio and the safe area at the top (CSS
// pixels); the canvas is sized in device pixels.
EMSCRIPTEN_KEEPALIVE void web_resize(int cssW, int cssH, float dpr, float safeTop)
{
	if (!winmain::MainWindow || cssW <= 0 || cssH <= 0)
		return;
	DevicePixelRatio = dpr > 0 ? dpr : 1;
	SafeTop = safeTop > 0 ? safeTop : 0;
	SDL_SetWindowSize(winmain::MainWindow, static_cast<int>(cssW * DevicePixelRatio),
	                  static_cast<int>(cssH * DevicePixelRatio));
	fullscrn::window_size_changed();
}

// Menu commands; same order as `Command` in web/src/bridge.ts.
enum class WebCommand : int
{
	Pause = 0,
	NewGame,
	SetPlayers,
	SetSounds,
	SetMusic,
	SetSoundVolume,
	SetMusicVolume,
	SetLanguage,
	SetResolution,
	SetPrefer3DPB,
	SetHideImGuiMenu,
	SetMusicMuted,
	SetTopDownView,
};

// Quick mute: the music keeps playing at volume 0; Options.MusicVolume is kept.
static bool MusicMuted = false;

static int VolumeToPercent(int volume)
{
	return (volume * 100 + options::MaxVolume / 2) / options::MaxVolume;
}

static int PercentToVolume(int percent)
{
	// Rounded both ways so a percent survives the trip through the engine's 0..128 scale.
	return (Clamp(percent, 0, 100) * options::MaxVolume + 50) / 100;
}

EMSCRIPTEN_KEEPALIVE void web_command(int cmd, int arg)
{
	auto& opt = options::Options;
	auto tableLoaded = pb::MainTable != nullptr;
	switch (static_cast<WebCommand>(cmd))
	{
	case WebCommand::Pause:
		if (tableLoaded && (arg != 0) != winmain::single_step)
			winmain::pause(true);
		break;
	case WebCommand::NewGame:
		if (tableLoaded)
			winmain::new_game();
		break;
	case WebCommand::SetPlayers:
		if (arg >= 1 && arg <= 4)
			options::toggle(static_cast<Menu1>(static_cast<int>(Menu1::OnePlayer) + arg - 1));
		break;
	case WebCommand::SetSounds:
		if (tableLoaded && opt.Sounds != (arg != 0))
			options::toggle(Menu1::Sounds);
		break;
	case WebCommand::SetMusic:
		if (tableLoaded && opt.Music != (arg != 0))
			options::toggle(Menu1::Music);
		break;
	case WebCommand::SetSoundVolume:
		opt.SoundVolume = PercentToVolume(arg);
		if (tableLoaded)
			Sound::SetVolume(opt.SoundVolume);
		break;
	case WebCommand::SetMusicVolume:
		opt.MusicVolume = PercentToVolume(arg);
		if (tableLoaded && !MusicMuted)
			midi::SetVolume(opt.MusicVolume);
		break;
	case WebCommand::SetLanguage:
		if (arg >= 0 && arg < static_cast<int>(Lang::Max) &&
			translations::GetCurrentLanguage()->Language != translations::Languages[arg].Language)
		{
			translations::SetCurrentLanguage(translations::Languages[arg].ShortName);
			winmain::Restart();
		}
		break;
	case WebCommand::SetResolution:
		if (tableLoaded && arg >= -1 && arg <= 2)
			options::toggle(arg < 0 ? Menu1::MaximumResolution : static_cast<Menu1>(static_cast<int>(Menu1::R640x480) + arg));
		break;
	case WebCommand::SetPrefer3DPB:
		if (opt.Prefer3DPBGameData != (arg != 0))
			options::toggle(Menu1::Prefer3DPBGameData);
		break;
	case WebCommand::SetMusicMuted:
		MusicMuted = arg != 0;
		// midi::Volume is reapplied on every track change, so 0 keeps later songs silent too.
		if (tableLoaded)
			midi::SetVolume(MusicMuted ? 0 : opt.MusicVolume);
		break;
	case WebCommand::SetHideImGuiMenu:
		winmain::WebHideImGuiMenu = arg != 0;
		break;
	case WebCommand::SetTopDownView:
		opt.TopDownView = arg != 0;
		break;
	default:
		break;
	}

	// A saved option changed: write it now. Saving only when the page hides is not
	// enough, because a reload or a closed tab ends the page before IndexedDB is written.
	switch (static_cast<WebCommand>(cmd))
	{
	case WebCommand::SetPlayers:
	case WebCommand::SetSounds:
	case WebCommand::SetMusic:
	case WebCommand::SetSoundVolume:
	case WebCommand::SetMusicVolume:
	case WebCommand::SetResolution:
	case WebCommand::SetPrefer3DPB:
	case WebCommand::SetTopDownView:
		SaveSettingsAndScores();
		web_dispatch_js("sync", "{}");
		break;
	default:
		break;
	}
}

// Waits for the next key for gameplay action `binding` (0..5); `pinball:keys` follows.
EMSCRIPTEN_KEEPALIVE void web_capture_key(int binding)
{
	if (binding < 0 || binding >= WebKeyCount)
		return;
	if (CapturingKey >= 0)
		options::Options.Key[CapturingKey].Inputs[0] = CapturePrevious;
	CapturingKey = binding;
	CapturePrevious = options::Options.Key[binding].Inputs[0];
	options::WaitForInput(&options::Options.Key[binding].Inputs[0]);
}

EMSCRIPTEN_KEEPALIVE void web_cancel_key_capture()
{
	if (CapturingKey < 0)
		return;
	options::Options.Key[CapturingKey].Inputs[0] = CapturePrevious;
	options::WaitForInput(nullptr);
	CapturingKey = -1;
}

// Gameplay keys back to the original ones.
EMSCRIPTEN_KEEPALIVE void web_reset_keys()
{
	web_cancel_key_capture();
	for (int i = 0; i < WebKeyCount; i++)
		options::Options.Key[i].Reset();
	SaveSettingsAndScores();
	web_dispatch_js("sync", "{}");
	web_dispatch_js("keys", ("{\"keys\":" + KeysJson() + "}").c_str());
}

// Snapshot of the state the web menu shows, as JSON.
EMSCRIPTEN_KEEPALIVE const char* web_get_state()
{
	static std::string json;
	auto& opt = options::Options;
	auto current = translations::GetCurrentLanguage();
	json = "{";
	json += "\"paused\":" + std::string(winmain::single_step ? "true" : "false");
	json += ",\"gameMode\":" + std::to_string(static_cast<int>(pb::game_mode));
	json += ",\"players\":" + std::to_string(opt.Players.V);
	json += ",\"sounds\":" + std::string(opt.Sounds ? "true" : "false");
	json += ",\"music\":" + std::string(opt.Music ? "true" : "false");
	json += ",\"soundVolume\":" + std::to_string(VolumeToPercent(opt.SoundVolume.V));
	json += ",\"musicVolume\":" + std::to_string(VolumeToPercent(opt.MusicVolume.V));
	json += ",\"language\":" + std::to_string(static_cast<int>(current->Language));
	json += ",\"languages\":[";
	for (int i = 0; i < static_cast<int>(Lang::Max); i++)
	{
		auto& l = translations::Languages[i];
		if (i)
			json += ",";
		json += "{\"index\":" + std::to_string(static_cast<int>(l.Language)) + ",\"short\":\"" + JsonEscape(l.ShortName) +
			"\",\"name\":\"" + JsonEscape(l.DisplayName) + "\"}";
	}
	json += "]";
	json += ",\"resolution\":" + std::to_string(opt.Resolution.V);
	json += ",\"maxResolution\":" + std::to_string(pb::MainTable ? fullscrn::GetMaxResolution() : 0);
	json += ",\"prefer3dpb\":" + std::string(opt.Prefer3DPBGameData ? "true" : "false");
	json += ",\"topDown\":" + std::string(opt.TopDownView ? "true" : "false");
	json += ",\"fullTilt\":" + std::string(pb::FullTiltMode ? "true" : "false");
	json += ",\"keys\":" + KeysJson();
	json += ",\"highScores\":[";
	for (int i = 0; i < 5; i++)
	{
		auto& h = high_score::highscore_table[i];
		if (i)
			json += ",";
		std::string name(h.Name, strnlen(h.Name, sizeof h.Name));
		json += "{\"name\":\"" + JsonEscape(name.c_str()) + "\",\"score\":" + std::to_string(h.Score) + "}";
	}
	json += "]}";
	return json.c_str();
}

EMSCRIPTEN_KEEPALIVE void web_reset_timing()
{
	winmain::WebResetTiming();
}

// Touch controls: binding is a GameBindings value (0..5 are the table actions).
EMSCRIPTEN_KEEPALIVE void web_input(int binding, int down)
{
	if (binding < ~GameBindings::Min || binding >= ~GameBindings::Max)
		return;
	auto b = static_cast<GameBindings>(binding);
	if (down)
		pb::BindingDown(b);
	else
		pb::BindingUp(b);
}

// Text typed in the shell's name field (touch devices), sent as SDL text events
// so ImGui receives it exactly like keyboard typing.
EMSCRIPTEN_KEEPALIVE void web_text_input(const char* utf8)
{
	if (!utf8 || !winmain::MainWindow)
		return;
	SDL_Event event{};
	event.type = SDL_TEXTINPUT;
	event.text.windowID = SDL_GetWindowID(winmain::MainWindow);
	const size_t max = sizeof event.text.text - 1;
	for (auto p = utf8; *p;)
	{
		// Split into chunks that fit the event, never inside a UTF-8 sequence.
		size_t n = 0;
		while (p[n] && n < max)
		{
			size_t len = 1;
			while (p[n + len] && (static_cast<unsigned char>(p[n + len]) & 0xC0) == 0x80)
				len++;
			if (n + len > max)
				break;
			n += len;
		}
		if (n == 0)
			break;
		memcpy(event.text.text, p, n);
		event.text.text[n] = 0;
		SDL_PushEvent(&event);
		p += n;
	}
}

// Same order as `TextKey` in web/src/bridge.ts.
enum class WebTextKey : int { Backspace = 0, Enter };

EMSCRIPTEN_KEEPALIVE void web_text_key(int key)
{
	if (!winmain::MainWindow)
		return;
	SDL_Keycode sym;
	SDL_Scancode scancode;
	switch (static_cast<WebTextKey>(key))
	{
	case WebTextKey::Backspace:
		sym = SDLK_BACKSPACE, scancode = SDL_SCANCODE_BACKSPACE;
		break;
	case WebTextKey::Enter:
		sym = SDLK_RETURN, scancode = SDL_SCANCODE_RETURN;
		break;
	default:
		return;
	}
	SDL_Event event{};
	event.key.windowID = SDL_GetWindowID(winmain::MainWindow);
	event.key.keysym.sym = sym;
	event.key.keysym.scancode = scancode;
	event.type = SDL_KEYDOWN;
	event.key.state = SDL_PRESSED;
	SDL_PushEvent(&event);
	event.type = SDL_KEYUP;
	event.key.state = SDL_RELEASED;
	SDL_PushEvent(&event);
}
}
