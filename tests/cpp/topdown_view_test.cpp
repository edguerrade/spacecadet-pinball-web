// Tests for the top-down view: undoing the table's perspective with a warped mesh.
#include "topdown_view.h"
#include <cassert>
#include <cmath>
#include <cstdio>

// The 3D Pinball camera (PINBALL.DAT camera_info, 640x480) and the table's
// projection center (table attribute 700).
static PerspectiveParams Pinball()
{
	return {-0.913545f, 0.406737f, 3.791398f, 24.675402f, -400.0007f, 183.0f, 238.0f};
}

static bool near(float a, float b, float eps) { return std::fabs(a - b) < eps; }

static void unproject_is_the_inverse_of_project()
{
	auto p = Pinball();
	for (float x : {-8.0f, 0.0f, 5.5f})
		for (float y : {-14.0f, 0.0f, 13.0f})
		{
			auto s = ProjectToScreen(p, x, y);
			auto w = UnprojectFromScreen(p, s.x, s.y);
			assert(near(w.x, x, 1e-3f) && near(w.y, y, 1e-3f));
		}
}

static void far_end_of_the_table_is_at_the_top_of_the_screen()
{
	auto p = Pinball();
	// The flippers (y ~ 13) are drawn low on the screen, the far end (y ~ -14) high.
	assert(ProjectToScreen(p, 0, -14).y < ProjectToScreen(p, 0, 13).y);
}

static void view_covers_the_board_from_top_to_bottom_without_leaving_it()
{
	auto p = Pinball();
	auto v = ComputeTopDownView(p, 375, 416);
	// Top and bottom edges of the view are the top and bottom rows of the board.
	assert(near(ProjectToScreen(p, v.left, v.top).y, 0, 0.01f));
	assert(near(ProjectToScreen(p, v.left, v.bottom).y, 416, 0.01f));
	// The bottom corners are the bottom corners of the board...
	assert(near(ProjectToScreen(p, v.left, v.bottom).x, 0, 0.01f));
	assert(near(ProjectToScreen(p, v.right, v.bottom).x, 375, 0.01f));
	// ...and every other point of the view is inside the board (no empty areas).
	for (float t : {0.0f, 0.5f, 1.0f})
	{
		auto s = ProjectToScreen(p, v.left + (v.right - v.left) * t, v.top);
		assert(s.x >= -0.01f && s.x <= 375.01f);
	}
	// Square in table units: the width/height ratio of the area it shows.
	assert(near(v.aspect, std::fabs(v.right - v.left) / std::fabs(v.bottom - v.top), 1e-5f));
	assert(v.aspect > 0.45f && v.aspect < 0.75f);
}

static void left_of_the_view_is_left_of_the_screen()
{
	auto p = Pinball(); // the camera mirrors x (negative D): the view must not
	auto v = ComputeTopDownView(p, 375, 416);
	auto l = ProjectToScreen(p, v.left, 0).x, r = ProjectToScreen(p, v.right, 0).x;
	assert(l < r);
}

static void mesh_maps_the_view_rectangle_onto_the_board()
{
	auto p = Pinball();
	auto v = ComputeTopDownView(p, 375, 416);
	TopDownMesh m;
	BuildTopDownMesh(p, v, 4, 6, m);
	assert(m.vertices.size() == 5u * 7u);
	assert(m.indices.size() == 4u * 6u * 6u);
	for (auto i : m.indices)
		assert(i >= 0 && i < static_cast<int>(m.vertices.size()));

	// Corners: (u, v) in the destination, (sx, sy) in the board.
	auto& tl = m.vertices.front();
	auto& br = m.vertices.back();
	assert(tl.u == 0 && tl.v == 0 && br.u == 1 && br.v == 1);
	assert(near(tl.sy, 0, 0.01f));
	assert(near(br.sx, 375, 0.01f) && near(br.sy, 416, 0.01f));

	// Every vertex samples the board where the table point under it is drawn.
	for (auto& vert : m.vertices)
	{
		auto wx = v.left + (v.right - v.left) * vert.u;
		auto wy = v.top + (v.bottom - v.top) * vert.v;
		auto s = ProjectToScreen(p, wx, wy);
		assert(near(vert.sx, s.x, 1e-3f) && near(vert.sy, s.y, 1e-3f));
	}
}

static void mesh_rows_are_closer_together_on_screen_at_the_far_end()
{
	// Equal steps on the table are shorter on screen far away: that is the
	// perspective the view undoes.
	auto p = Pinball();
	auto v = ComputeTopDownView(p, 375, 416);
	TopDownMesh m;
	BuildTopDownMesh(p, v, 1, 10, m);
	auto rowY = [&](int r) { return m.vertices[r * 2].sy; };
	assert(rowY(1) - rowY(0) < rowY(10) - rowY(9));
}

int main()
{
	unproject_is_the_inverse_of_project();
	far_end_of_the_table_is_at_the_top_of_the_screen();
	view_covers_the_board_from_top_to_bottom_without_leaving_it();
	left_of_the_view_is_left_of_the_screen();
	mesh_maps_the_view_rectangle_onto_the_board();
	mesh_rows_are_closer_together_on_screen_at_the_far_end();
	std::puts("topdown_view: all tests passed");
	return 0;
}
