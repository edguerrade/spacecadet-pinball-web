// Tests for ComputeLayout (landscape / portrait placement of board and sidebar).
#include "layout.h"
#include <cassert>
#include <cmath>
#include <cstdio>

static bool near(float a, float b) { return std::fabs(a - b) < 0.6f; }

static void landscape_keeps_original_arrangement()
{
	auto l = ComputeLayout(1280, 720, 640, 480, 375, true);
	assert(!l.portrait);
	assert(near(l.board.h, 720));
	assert(near(l.board.w, 562.5f));
	assert(near(l.board.x, 160));
	assert(near(l.sidebar.x, l.board.x + l.board.w));
	assert(near(l.sidebar.w, 397.5f));
	assert(near(l.sidebar.y, l.board.y));
}

static void portrait_puts_sidebar_above_and_board_at_the_bottom()
{
	auto l = ComputeLayout(390, 844, 640, 480, 375, true);
	assert(l.portrait);
	assert(near(l.sidebar.y, 0));
	assert(l.sidebar.y + l.sidebar.h <= l.board.y + 0.6f);
	assert(near(l.board.y + l.board.h, 844));
	assert(l.board.x >= -0.01f && l.board.x + l.board.w <= 390.01f);
	assert(near(l.board.w, 390)); // board uses the full width
	// Aspect ratios are preserved
	assert(near(l.board.w / l.board.h * 480, 375));
	assert(near(l.sidebar.w / l.sidebar.h * 480, 265));
}

static void portrait_not_allowed_falls_back_to_landscape()
{
	auto l = ComputeLayout(390, 844, 640, 480, 375, false);
	assert(!l.portrait);
	assert(near(l.board.w + l.sidebar.w, 390));
}

static void board_never_takes_more_than_seventy_percent_of_height_in_portrait()
{
	auto l = ComputeLayout(600, 900, 640, 480, 375, true);
	assert(l.portrait);
	assert(l.board.h <= 0.7f * 900 + 0.6f);
	assert(l.sidebar.h > 0);
}

static void text_rect_in_sidebar_follows_the_sidebar_in_portrait()
{
	auto l = ComputeLayout(390, 844, 640, 480, 375, true);
	// A text box inside the sidebar part of the virtual screen (x >= 375)
	LayoutRect r = MapVScreenRect(l, 640, 480, 375, {400, 100, 200, 40});
	const auto s = l.sidebar.w / 265;
	assert(near(r.x, l.sidebar.x + 25 * s));
	assert(near(r.y, l.sidebar.y + 100 * s));
	assert(near(r.w, 200 * s));
	assert(near(r.h, 40 * s));
	assert(near(MapVScreenScale(l, 640, 375, 400), s));
}

static void text_rect_in_board_follows_the_board()
{
	auto l = ComputeLayout(390, 844, 640, 480, 375, true);
	LayoutRect r = MapVScreenRect(l, 640, 480, 375, {10, 20, 30, 40});
	const auto s = l.board.w / 375;
	assert(near(r.x, l.board.x + 10 * s));
	assert(near(r.y, l.board.y + 20 * s));
	assert(near(r.w, 30 * s));
	assert(near(MapVScreenScale(l, 640, 375, 10), s));
}

static void text_rect_in_landscape_matches_the_plain_scale()
{
	auto l = ComputeLayout(1280, 720, 640, 480, 375, true);
	LayoutRect r = MapVScreenRect(l, 640, 480, 375, {400, 100, 200, 40});
	assert(near(r.x, 160 + 400 * 1.5f));
	assert(near(r.y, 100 * 1.5f));
	assert(near(r.w, 300));
}

// Top-down view: the board is drawn with its own shape (width / height = aspect).
static void landscape_with_board_aspect_keeps_the_shape_and_the_sidebar_scale()
{
	auto l = ComputeLayout(1280, 720, 640, 480, 375, true, 0.58f);
	assert(!l.portrait);
	assert(near(l.board.h, 720));
	assert(near(l.board.w, 720 * 0.58f));
	assert(near(l.sidebar.x, l.board.x + l.board.w));
	assert(near(l.sidebar.h, 720));
	assert(near(l.sidebar.w, 265 * 720 / 480.0f)); // same scale as without the view
	assert(near(l.board.x, 1280 - (l.board.x + l.board.w + l.sidebar.w))); // centered
}

static void landscape_with_board_aspect_fits_a_narrow_window()
{
	auto l = ComputeLayout(700, 720, 640, 480, 375, true, 0.58f);
	assert(l.board.x >= -0.01f && l.sidebar.x + l.sidebar.w <= 700.6f);
	assert(near(l.board.w / l.board.h, 0.58f));
}

static void portrait_with_board_aspect_keeps_the_shape_at_the_bottom()
{
	auto l = ComputeLayout(390, 844, 640, 480, 375, true, 0.58f);
	assert(l.portrait);
	assert(near(l.board.w / l.board.h * 100, 58));
	assert(near(l.board.y + l.board.h, 844));
	assert(near(l.board.x, (390 - l.board.w) / 2));
	assert(l.board.w <= 390.01f && l.board.h <= 0.7f * 844 + 0.6f);
	assert(l.sidebar.y + l.sidebar.h <= l.board.y + 0.6f);
}

// Compact score panel (portrait, top-down view): only the score row, the ball count
// and the two text boxes are shown, so the table can take the full width.
static CompactPanel PinballPanel(float top = 0)
{
	// 3D Pinball, 640x480: the black inside of each piece (4 px around the box).
	CompactPanel c{};
	c.scoreRow = {399, 193, 173, 30}; // player number + score
	c.ball = {489, 148, 79, 30};      // "BALL" + ball count
	c.info = {401, 235, 173, 52};     // info text box
	c.mission = {401, 299, 173, 96};  // mission text box
	c.reserveW = 116;                 // the page's buttons at the top right
	c.reserveH = 52;
	c.top = top;                      // safe area (notch)
	c.gap = 6;
	return c;
}

static bool inside(const LayoutRect& r, float W, float H)
{
	return r.x >= -0.01f && r.y >= -0.01f && r.x + r.w <= W + 0.01f && r.y + r.h <= H + 0.01f;
}

static bool overlap(const LayoutRect& a, const LayoutRect& b)
{
	return a.x < b.x + b.w - 0.01f && b.x < a.x + a.w - 0.01f && a.y < b.y + b.h - 0.01f && b.y < a.y + a.h - 0.01f;
}

static void compact_panel_lets_the_top_down_table_take_the_full_width()
{
	auto panel = PinballPanel();
	auto plain = ComputeLayout(390, 844, 600, 416, 375, true, 0.58f);
	auto l = ComputeLayout(390, 844, 600, 416, 375, true, 0.58f, &panel);
	assert(l.portrait);
	assert(l.pieceCount == 4);
	assert(near(l.board.w, 390));
	assert(near(l.board.w / l.board.h * 100, 58));
	assert(near(l.board.y + l.board.h, 844));
	assert(l.board.h > plain.board.h + 50);
	for (int i = 0; i < 4; i++)
	{
		auto& d = l.pieces[i].dst;
		assert(inside(d, 390, 844));
		assert(d.y + d.h <= l.board.y + 0.6f); // above the table
		for (int j = 0; j < i; j++)
			assert(!overlap(d, l.pieces[j].dst));
		// One scale for every piece, the same both ways (no stretching).
		assert(near(d.w / l.pieces[i].src.w * 100, l.pieces[0].dst.w / l.pieces[0].src.w * 100));
		assert(near(d.h / l.pieces[i].src.h * 100, d.w / l.pieces[i].src.w * 100));
	}
}

static void compact_panel_rows_start_at_the_same_x()
{
	auto panel = PinballPanel();
	auto l = ComputeLayout(390, 844, 600, 416, 375, true, 0.58f, &panel);
	assert(near(l.pieces[0].dst.x, l.pieces[2].dst.x));
}

static void compact_panel_keeps_clear_of_the_buttons_at_the_top_right()
{
	auto panel = PinballPanel();
	auto l = ComputeLayout(390, 844, 600, 416, 375, true, 0.58f, &panel);
	const LayoutRect buttons{390 - 116, 0, 116, 52};
	for (int i = 0; i < l.pieceCount; i++)
		assert(!overlap(l.pieces[i].dst, buttons));
}

static void compact_panel_maps_text_boxes_and_their_scale()
{
	auto panel = PinballPanel();
	auto l = ComputeLayout(390, 844, 600, 416, 375, true, 0.58f, &panel);
	auto& info = l.pieces[2];
	auto s = info.dst.w / info.src.w;
	// The info text box (405, 239, 165 x 44) lands inside its piece.
	auto r = MapVScreenRect(l, 600, 416, 375, {405, 239, 165, 44});
	assert(near(r.x, info.dst.x + 4 * s) && near(r.y, info.dst.y + 4 * s));
	assert(near(r.w, 165 * s) && near(r.h, 44 * s));
	assert(near(MapVScreenScale(l, 600, 375, 405) * 100, s * 100));
	// And the mission box in the mission piece.
	auto& mission = l.pieces[3];
	auto m = MapVScreenRect(l, 600, 416, 375, {405, 303, 165, 88});
	assert(near(m.x, mission.dst.x + 4 * s) && near(m.y, mission.dst.y + 4 * s));
}

static void compact_panel_only_in_portrait()
{
	auto panel = PinballPanel();
	auto l = ComputeLayout(1280, 720, 600, 416, 375, true, 0.58f, &panel);
	assert(!l.portrait);
	assert(l.pieceCount == 0);
}

static void compact_panel_does_not_grow_without_limit_on_a_tablet()
{
	auto panel = PinballPanel();
	auto l = ComputeLayout(768, 1024, 600, 416, 375, true, 0.58f, &panel);
	float bottom = 0;
	for (int i = 0; i < l.pieceCount; i++)
		bottom = std::max(bottom, l.pieces[i].dst.y + l.pieces[i].dst.h);
	assert(bottom <= 0.25f * 1024 + 0.6f);
	assert(near(l.board.y + l.board.h, 1024));
}

static LayoutRect grow(const LayoutRect& r, float g)
{
	return {r.x - g, r.y - g, r.w + 2 * g, r.h + 2 * g};
}

static void compact_panel_pieces_are_apart_and_clear_of_the_table()
{
	auto panel = PinballPanel();
	auto l = ComputeLayout(390, 844, 600, 416, 375, true, 0.58f, &panel);
	for (int i = 0; i < l.pieceCount; i++)
	{
		// Room for a frame around each piece: half the gap on every side.
		assert(inside(grow(l.pieces[i].dst, panel.gap / 2), 390, 844));
		assert(l.pieces[i].dst.y + l.pieces[i].dst.h + panel.gap <= l.board.y + 0.6f);
		for (int j = 0; j < i; j++)
			assert(!overlap(grow(l.pieces[i].dst, panel.gap / 2), grow(l.pieces[j].dst, panel.gap / 2)));
	}
}

static void compact_panel_keeps_a_gap_to_a_table_that_fills_the_height()
{
	// A short phone: the table is limited by the height and comes right under the panel.
	auto panel = PinballPanel();
	auto l = ComputeLayout(360, 640, 600, 416, 375, true, 0.58f, &panel);
	assert(near(l.board.y + l.board.h, 640));
	assert(l.board.w < 360 - 1);
	for (int i = 0; i < l.pieceCount; i++)
		assert(l.pieces[i].dst.y + l.pieces[i].dst.h + panel.gap <= l.board.y + 0.01f);
}

static void compact_panel_stays_below_the_notch()
{
	auto panel = PinballPanel(47);
	auto l = ComputeLayout(390, 844, 600, 416, 375, true, 0.58f, &panel);
	for (int i = 0; i < l.pieceCount; i++)
		assert(l.pieces[i].dst.y >= 47 + panel.gap / 2 - 0.01f);
	// The buttons move down with the notch too.
	panel.reserveH = 47 + 52;
	l = ComputeLayout(390, 844, 600, 416, 375, true, 0.58f, &panel);
	const LayoutRect buttons{390 - 116, 0, 116, 47 + 52};
	for (int i = 0; i < l.pieceCount; i++)
		assert(!overlap(l.pieces[i].dst, buttons));
}

int main()
{
	text_rect_in_sidebar_follows_the_sidebar_in_portrait();
	text_rect_in_board_follows_the_board();
	text_rect_in_landscape_matches_the_plain_scale();
	landscape_keeps_original_arrangement();
	portrait_puts_sidebar_above_and_board_at_the_bottom();
	portrait_not_allowed_falls_back_to_landscape();
	board_never_takes_more_than_seventy_percent_of_height_in_portrait();
	landscape_with_board_aspect_keeps_the_shape_and_the_sidebar_scale();
	landscape_with_board_aspect_fits_a_narrow_window();
	portrait_with_board_aspect_keeps_the_shape_at_the_bottom();
	compact_panel_lets_the_top_down_table_take_the_full_width();
	compact_panel_keeps_clear_of_the_buttons_at_the_top_right();
	compact_panel_rows_start_at_the_same_x();
	compact_panel_maps_text_boxes_and_their_scale();
	compact_panel_only_in_portrait();
	compact_panel_does_not_grow_without_limit_on_a_tablet();
	compact_panel_pieces_are_apart_and_clear_of_the_table();
	compact_panel_stays_below_the_notch();
	compact_panel_keeps_a_gap_to_a_table_that_fills_the_height();
	std::puts("layout_test: OK");
	return 0;
}
