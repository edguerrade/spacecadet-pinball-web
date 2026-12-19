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

void web::OnFrame(WebGameState state)
{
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
			options::SaveAll();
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
	web_dispatch_js("dialog", open ? "{\"open\":true}" : "{\"open\":false}");
}

static float DevicePixelRatio = 1;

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

void web::RequestRestart()
{
	options::SaveAll();
	web_dispatch_js("restart", "{}");
}

extern "C" {
EMSCRIPTEN_KEEPALIVE void web_save()
{
	options::SaveAll();
}

// Window size in CSS pixels and the device pixel ratio; the canvas is sized in device pixels.
EMSCRIPTEN_KEEPALIVE void web_resize(int cssW, int cssH, float dpr)
{
	if (!winmain::MainWindow || cssW <= 0 || cssH <= 0)
		return;
	DevicePixelRatio = dpr > 0 ? dpr : 1;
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
};

static int PercentToVolume(int percent)
{
	return Clamp(percent, 0, 100) * options::MaxVolume / 100;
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
		if (tableLoaded)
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
	case WebCommand::SetHideImGuiMenu:
		winmain::WebHideImGuiMenu = arg != 0;
		break;
	default:
		break;
	}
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
	json += ",\"soundVolume\":" + std::to_string(opt.SoundVolume.V * 100 / options::MaxVolume);
	json += ",\"musicVolume\":" + std::to_string(opt.MusicVolume.V * 100 / options::MaxVolume);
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
	json += ",\"fullTilt\":" + std::string(pb::FullTiltMode ? "true" : "false");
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
}
