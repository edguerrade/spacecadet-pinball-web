#pragma once
#include <algorithm>

// Where the table (board) and the score panel (sidebar) of the virtual screen are
// drawn in the window. Pure math, no SDL, so it can be unit tested.
struct LayoutRect
{
	float x, y, w, h;
};

struct LayoutRects
{
	LayoutRect board;
	LayoutRect sidebar;
	bool portrait;
};

// winW/winH: window size in pixels. vW/vH: virtual screen size. boardW: width of the
// board part of the virtual screen (the rest, on the right, is the sidebar).
// Landscape (or portrait not allowed): the original side-by-side layout, scaled to fit
// and centered. Portrait: the board fills the width (at most 70% of the height) and
// sits at the bottom, near the thumbs; the sidebar fills the space above it.
inline LayoutRects ComputeLayout(int winW, int winH, int vW, int vH, int boardW, bool allowPortrait)
{
	const auto W = static_cast<float>(winW), H = static_cast<float>(winH);
	const auto vw = static_cast<float>(vW), vh = static_cast<float>(vH), bw = static_cast<float>(boardW);
	const auto sw = vw - bw;
	LayoutRects out{};

	if (!allowPortrait || winH <= winW)
	{
		const auto scale = std::min(W / vw, H / vh);
		const auto x = (W - vw * scale) / 2, y = (H - vh * scale) / 2;
		out.board = {x, y, bw * scale, vh * scale};
		out.sidebar = {x + bw * scale, y, sw * scale, vh * scale};
		out.portrait = false;
		return out;
	}

	const auto boardScale = std::min(W / bw, 0.7f * H / vh);
	const auto boardH = vh * boardScale, boardWpx = bw * boardScale;
	out.board = {(W - boardWpx) / 2, H - boardH, boardWpx, boardH};

	const auto area = H - boardH;
	const auto sideScale = std::min(W / sw, area / vh);
	const auto sideW = sw * sideScale, sideH = vh * sideScale;
	out.sidebar = {(W - sideW) / 2, 0, sideW, sideH};
	out.portrait = true;
	return out;
}

// Scale (window pixels per virtual-screen pixel) of the part of the layout that holds
// virtual-screen x coordinate vx: the board left of boardW, the sidebar right of it.
inline float MapVScreenScale(const LayoutRects& l, int vW, int boardW, float vx)
{
	if (vx >= static_cast<float>(boardW))
		return l.sidebar.w / static_cast<float>(vW - boardW);
	return l.board.w / static_cast<float>(boardW);
}

// Where a rectangle of the virtual screen (e.g. a score panel text box) is drawn in
// the window, following the board or the sidebar it belongs to.
inline LayoutRect MapVScreenRect(const LayoutRects& l, int vW, int vH, int boardW, LayoutRect r)
{
	(void)vH;
	const auto s = MapVScreenScale(l, vW, boardW, r.x);
	if (r.x >= static_cast<float>(boardW))
		return {l.sidebar.x + (r.x - boardW) * s, l.sidebar.y + r.y * s, r.w * s, r.h * s};
	return {l.board.x + r.x * s, l.board.y + r.y * s, r.w * s, r.h * s};
}
