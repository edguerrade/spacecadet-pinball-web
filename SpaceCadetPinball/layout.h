#pragma once
#include <algorithm>

// Where the table (board) and the score panel (sidebar) of the virtual screen are
// drawn in the window. Pure math, no SDL, so it can be unit tested.
struct LayoutRect
{
	float x, y, w, h;
};

// A part of the virtual screen (src) drawn somewhere in the window (dst).
struct PanelPiece
{
	LayoutRect src, dst;
};

struct LayoutRects
{
	LayoutRect board;
	LayoutRect sidebar;
	bool portrait;
	// Compact score panel: when pieceCount > 0 only these parts of the sidebar are
	// drawn (sidebar is then their bounding box).
	int pieceCount;
	PanelPiece pieces[4];
};

// The parts of the sidebar a compact panel shows, in virtual-screen pixels: score row
// (player number + score), ball count, info and mission boxes. The rest is window
// pixels: room kept free at the top right (the page's buttons), the safe area at the
// top (notch) and the gap between pieces (each piece's frame is drawn in it).
struct CompactPanel
{
	LayoutRect scoreRow, ball, info, mission;
	float reserveW, reserveH, top, gap;
};

// Portrait only: score row and ball count on a first row, the two text boxes on a
// second one, as wide as the window allows and at most a quarter of its height.
inline void PlaceCompactPanel(LayoutRects& out, const CompactPanel& c, float W, float H)
{
	const auto g = c.gap;
	const auto row1W = c.scoreRow.w + c.ball.w, row2W = c.info.w + c.mission.w;
	const auto row1H = std::max(c.scoreRow.h, c.ball.h), row2H = std::max(c.info.h, c.mission.h);
	auto s = std::min((W - 3 * g) / row2W, (W - c.reserveW - 3 * g) / row1W);
	s = std::min(s, (0.25f * H - c.top - 3 * g) / (row1H + row2H));
	s = std::min(s, (0.25f * H - c.reserveH - 2 * g) / row2H);

	// Both rows start at the same x: the second row centered, unless the first one
	// would then run into the buttons.
	const auto x0 = std::min((W - row2W * s - g) / 2, W - c.reserveW - g - row1W * s - g);
	const auto x1 = x0;
	const auto y1 = c.top + g;
	const auto y2 = std::max(y1 + row1H * s, c.reserveH) + g;
	const LayoutRect src[4] = {c.scoreRow, c.ball, c.info, c.mission};
	const LayoutRect dst[4] = {
		{x1, y1, c.scoreRow.w * s, c.scoreRow.h * s},
		{x1 + c.scoreRow.w * s + g, y1, c.ball.w * s, c.ball.h * s},
		{x0, y2, c.info.w * s, c.info.h * s},
		{x0 + c.info.w * s + g, y2, c.mission.w * s, c.mission.h * s},
	};
	out.pieceCount = 4;
	float left = W, right = 0;
	for (int i = 0; i < 4; i++)
	{
		out.pieces[i] = {src[i], dst[i]};
		left = std::min(left, dst[i].x);
		right = std::max(right, dst[i].x + dst[i].w);
	}
	out.sidebar = {left, y1, right - left, y2 + row2H * s - y1};
}

// winW/winH: window size in pixels. vW/vH: virtual screen size. boardW: width of the
// board part of the virtual screen (the rest, on the right, is the sidebar).
// Landscape (or portrait not allowed): the original side-by-side layout, scaled to fit
// and centered. Portrait: the board fills the width (at most 70% of the height) and
// sits at the bottom, near the thumbs; the sidebar fills the space above it.
// boardAspect: width / height the board is drawn with (the top-down view changes it);
// 0 keeps the board's own shape.
// compact (portrait only): draw just these parts of the sidebar, see PlaceCompactPanel.
inline LayoutRects ComputeLayout(int winW, int winH, int vW, int vH, int boardW, bool allowPortrait,
                                 float boardAspect = 0, const CompactPanel* compact = nullptr)
{
	const auto W = static_cast<float>(winW), H = static_cast<float>(winH);
	const auto vh = static_cast<float>(vH);
	const auto sw = static_cast<float>(vW - boardW);
	// Board width in virtual-screen pixels at the sidebar's scale.
	const auto bw = boardAspect > 0 ? vh * boardAspect : static_cast<float>(boardW);
	const auto vw = bw + sw;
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

	if (compact)
	{
		PlaceCompactPanel(out, *compact, W, H);
		const auto top = out.sidebar.y + out.sidebar.h + compact->gap;
		const auto scale = std::min(W / bw, (H - top) / vh);
		out.board = {(W - bw * scale) / 2, H - vh * scale, bw * scale, vh * scale};
		out.portrait = true;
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
	if (l.pieceCount > 0 && vx >= static_cast<float>(boardW))
		return l.pieces[0].dst.w / l.pieces[0].src.w;
	if (vx >= static_cast<float>(boardW))
		return l.sidebar.w / static_cast<float>(vW - boardW);
	return l.board.w / static_cast<float>(boardW);
}

// Where a rectangle of the virtual screen (e.g. a score panel text box) is drawn in
// the window, following the board or the sidebar it belongs to.
inline LayoutRect MapVScreenRect(const LayoutRects& l, int vW, int vH, int boardW, LayoutRect r)
{
	(void)vH;
	for (int i = 0; i < l.pieceCount; i++)
	{
		auto& p = l.pieces[i];
		if (r.x >= p.src.x && r.x < p.src.x + p.src.w && r.y >= p.src.y && r.y < p.src.y + p.src.h)
		{
			const auto ps = p.dst.w / p.src.w;
			return {p.dst.x + (r.x - p.src.x) * ps, p.dst.y + (r.y - p.src.y) * ps, r.w * ps, r.h * ps};
		}
	}
	const auto s = MapVScreenScale(l, vW, boardW, r.x);
	if (r.x >= static_cast<float>(boardW))
		return {l.sidebar.x + (r.x - boardW) * s, l.sidebar.y + r.y * s, r.w * s, r.h * s};
	return {l.board.x + r.x * s, l.board.y + r.y * s, r.w * s, r.h * s};
}
