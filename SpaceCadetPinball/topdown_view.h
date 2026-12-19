#pragma once
#include <cmath>
#include <vector>

// Top-down view: the table art is drawn in perspective; this undoes it for the table
// plane (z = 0) by drawing the board through a mesh whose vertices sample the board
// where each table point is drawn. Pure math, no SDL, so it can be unit tested.

// The camera in the form proj uses (see proj::ReverseXForm):
// x2 = x0 * D / z1 + cx, y2 = (A * y0 + F) * D / z1 + cy, z1 = G - B * y0.
struct PerspectiveParams
{
	float A, B, F, G, D, cx, cy;
};

struct TopDownPoint
{
	float x, y;
};

// Table point (z = 0) to board pixel.
inline TopDownPoint ProjectToScreen(const PerspectiveParams& p, float x0, float y0)
{
	const auto z1 = p.G - p.B * y0;
	return {x0 * p.D / z1 + p.cx, (p.A * y0 + p.F) * p.D / z1 + p.cy};
}

// Board pixel to table point (z = 0).
inline TopDownPoint UnprojectFromScreen(const PerspectiveParams& p, float x2, float y2)
{
	const auto x = (x2 - p.cx) / p.D, y = (y2 - p.cy) / p.D;
	const auto y0 = (y * p.G - p.F) / (p.A + p.B * y);
	return {x * (p.G - p.B * y0), y0};
}

// The table area shown: from the top row of the board to its bottom row, as wide as
// the bottom row (the nearest, so the narrowest on the table), so it never leaves the
// board. left/right/top/bottom are table coordinates of the view's edges as seen on
// screen; aspect is its width / height.
struct TopDownViewRect
{
	float left, right, top, bottom, aspect;
};

inline TopDownViewRect ComputeTopDownView(const PerspectiveParams& p, int boardW, int boardH)
{
	const auto bw = static_cast<float>(boardW), bh = static_cast<float>(boardH);
	TopDownViewRect v{};
	v.top = UnprojectFromScreen(p, p.cx, 0).y;
	v.bottom = UnprojectFromScreen(p, p.cx, bh).y;
	v.left = UnprojectFromScreen(p, 0, bh).x;
	v.right = UnprojectFromScreen(p, bw, bh).x;
	v.aspect = std::fabs(v.right - v.left) / std::fabs(v.bottom - v.top);
	return v;
}

struct TopDownVertex
{
	float u, v;   // position in the destination rectangle, 0..1
	float sx, sy; // board pixel it samples
};

struct TopDownMesh
{
	std::vector<TopDownVertex> vertices;
	std::vector<int> indices;
};

// A cols x rows grid of quads (two triangles each), vertices row by row from the top
// left. Between vertices the mapping is linear, so a fine grid follows the curve.
inline void BuildTopDownMesh(const PerspectiveParams& p, const TopDownViewRect& view, int cols, int rows,
                             TopDownMesh& mesh)
{
	mesh.vertices.clear();
	mesh.indices.clear();
	for (int r = 0; r <= rows; r++)
	{
		const auto v = static_cast<float>(r) / rows;
		const auto wy = view.top + (view.bottom - view.top) * v;
		for (int c = 0; c <= cols; c++)
		{
			const auto u = static_cast<float>(c) / cols;
			const auto wx = view.left + (view.right - view.left) * u;
			const auto s = ProjectToScreen(p, wx, wy);
			mesh.vertices.push_back({u, v, s.x, s.y});
		}
	}
	for (int r = 0; r < rows; r++)
		for (int c = 0; c < cols; c++)
		{
			const auto i = r * (cols + 1) + c;
			const auto j = i + cols + 1;
			mesh.indices.insert(mesh.indices.end(), {i, i + 1, j, i + 1, j + 1, j});
		}
}
