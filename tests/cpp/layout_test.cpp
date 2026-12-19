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
	std::puts("layout_test: OK");
	return 0;
}
