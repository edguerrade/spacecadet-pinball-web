#include "pch.h"
#include "web_bridge.h"
#include "options.h"
#include "pb.h"
#include "fullscrn.h"
#include "winmain.h"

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

void web::OnError(const char* title, const char* message)
{
	auto json = std::string("{\"title\":\"") + JsonEscape(title) + "\",\"message\":\"" + JsonEscape(message) + "\"}";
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
