#pragma once
// Bridge between the game engine and the web shell (JavaScript).
// Only compiled in the Emscripten build. C++ -> JS notifications are dispatched
// as `pinball:<name>` CustomEvents on window; JS -> C++ calls are the extern "C"
// web_* exports defined in web_bridge.cpp.

enum class WebGameState : int
{
	Idle = 0,
	Playing = 1,
	Paused = 2,
	GameOver = 3,
};

namespace web
{
	// `fatal`: the engine stops (an SDL error box); otherwise a warning.
	void OnError(bool fatal, const char* title, const char* message);
	// Called once per frame; emits `pinball:ready` on the first call and
	// `pinball:state` whenever the state changes.
	void OnFrame(WebGameState state);
	// An engine dialog (ImGui modal) opened or closed; the shell lets taps through to it.
	void OnDialog(bool open);
	// ImGui started or stopped wanting text (the high-score name field).
	void OnTextInput(bool active);
	// Board rectangle in window pixels; emits `pinball:layout` (CSS pixels) when it changes.
	void OnLayout(float x, float y, float w, float h);
	// The table tilted (too many nudges); emits `pinball:tilt`. Notification only.
	void OnTilt();
	// Window pixels per CSS pixel (devicePixelRatio).
	float PixelRatio();
	// Safe area at the top of the window (the notch), in CSS pixels.
	float SafeAreaTop();
	// Saves settings and asks the shell to persist storage and reload.
	void RequestRestart();
}
