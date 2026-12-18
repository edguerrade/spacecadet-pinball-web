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

int main()
{
	landscape_keeps_original_arrangement();
	portrait_puts_sidebar_above_and_board_at_the_bottom();
	portrait_not_allowed_falls_back_to_landscape();
	board_never_takes_more_than_seventy_percent_of_height_in_portrait();
	std::puts("layout_test: OK");
	return 0;
}
