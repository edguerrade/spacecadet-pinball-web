#pragma once
// Accented letters for the score panel's bitmap font (pure logic, no SDL).
//
// The original panel font only has ASCII glyphs, so the game switches to a system font
// for languages with accents. Here accented letters are composed from the font's own
// glyphs: the base letter plus a mark drawn in the same dot pattern. Lowercase letters
// get the mark in the free rows above them; capitals are drawn slightly shorter to make
// room. Inverted ! and ? are the originals turned upside down.
#include <algorithm>
#include <cstdint>
#include <string>
#include <vector>

namespace msgfont
{
	enum class Mark
	{
		None, Acute, Grave, Circumflex, Tilde, Diaeresis, Ring, Caron, DoubleAcute, Breve, DotAbove,
		Cedilla, Ogonek, Stroke, Dotless, Inverted,
	};

	struct Decomp
	{
		const char* base; // ASCII letter(s) the glyph is built from
		Mark mark;
	};

	// Reads one UTF-8 code point and advances p. Invalid bytes are returned as-is.
	inline uint32_t NextUtf8(const char*& p)
	{
		const auto c = static_cast<unsigned char>(*p++);
		if (c < 0x80)
			return c;
		int extra = c >= 0xF0 ? 3 : c >= 0xE0 ? 2 : c >= 0xC0 ? 1 : 0;
		uint32_t cp = extra == 3 ? c & 0x07 : extra == 2 ? c & 0x0F : extra == 1 ? c & 0x1F : c;
		for (; extra > 0; --extra)
		{
			const auto n = static_cast<unsigned char>(*p);
			if ((n & 0xC0) != 0x80)
				return 0xFFFD;
			cp = (cp << 6) | (n & 0x3F);
			++p;
		}
		return cp;
	}

	// How a non-ASCII code point is drawn with the ASCII font, if it can be.
	inline bool Decompose(uint32_t cp, Decomp& out)
	{
		struct Entry
		{
			uint32_t cp;
			const char* base;
			Mark mark;
		};
		static const Entry table[] = {
			{0x00A0, " ", Mark::None}, {0x00A1, "!", Mark::Inverted}, {0x00BF, "?", Mark::Inverted},
			{0x00DF, "ss", Mark::None}, {0x00E6, "ae", Mark::None}, {0x00C6, "AE", Mark::None},
			{0x0153, "oe", Mark::None}, {0x0152, "OE", Mark::None},
			{0x2019, "'", Mark::None}, {0x2018, "'", Mark::None}, {0x2013, "-", Mark::None},
			{0x00AB, "<<", Mark::None}, {0x00BB, ">>", Mark::None},
			// acute
			{0x00E1, "a", Mark::Acute}, {0x00E9, "e", Mark::Acute}, {0x00ED, "i", Mark::Acute},
			{0x00F3, "o", Mark::Acute}, {0x00FA, "u", Mark::Acute}, {0x00FD, "y", Mark::Acute},
			{0x00C1, "A", Mark::Acute}, {0x00C9, "E", Mark::Acute}, {0x00CD, "I", Mark::Acute},
			{0x00D3, "O", Mark::Acute}, {0x00DA, "U", Mark::Acute}, {0x00DD, "Y", Mark::Acute},
			{0x0107, "c", Mark::Acute}, {0x0106, "C", Mark::Acute}, {0x0144, "n", Mark::Acute},
			{0x0143, "N", Mark::Acute}, {0x015B, "s", Mark::Acute}, {0x015A, "S", Mark::Acute},
			{0x017A, "z", Mark::Acute}, {0x0179, "Z", Mark::Acute},
			// grave
			{0x00E0, "a", Mark::Grave}, {0x00E8, "e", Mark::Grave}, {0x00EC, "i", Mark::Grave},
			{0x00F2, "o", Mark::Grave}, {0x00F9, "u", Mark::Grave}, {0x00C0, "A", Mark::Grave},
			{0x00C8, "E", Mark::Grave}, {0x00CC, "I", Mark::Grave}, {0x00D2, "O", Mark::Grave},
			{0x00D9, "U", Mark::Grave},
			// circumflex
			{0x00E2, "a", Mark::Circumflex}, {0x00EA, "e", Mark::Circumflex}, {0x00EE, "i", Mark::Circumflex},
			{0x00F4, "o", Mark::Circumflex}, {0x00FB, "u", Mark::Circumflex}, {0x00C2, "A", Mark::Circumflex},
			{0x00CA, "E", Mark::Circumflex}, {0x00CE, "I", Mark::Circumflex}, {0x00D4, "O", Mark::Circumflex},
			{0x00DB, "U", Mark::Circumflex},
			// tilde
			{0x00E3, "a", Mark::Tilde}, {0x00F1, "n", Mark::Tilde}, {0x00F5, "o", Mark::Tilde},
			{0x00C3, "A", Mark::Tilde}, {0x00D1, "N", Mark::Tilde}, {0x00D5, "O", Mark::Tilde},
			// diaeresis
			{0x00E4, "a", Mark::Diaeresis}, {0x00EB, "e", Mark::Diaeresis}, {0x00EF, "i", Mark::Diaeresis},
			{0x00F6, "o", Mark::Diaeresis}, {0x00FC, "u", Mark::Diaeresis}, {0x00FF, "y", Mark::Diaeresis},
			{0x00C4, "A", Mark::Diaeresis}, {0x00CB, "E", Mark::Diaeresis}, {0x00CF, "I", Mark::Diaeresis},
			{0x00D6, "O", Mark::Diaeresis}, {0x00DC, "U", Mark::Diaeresis},
			// ring
			{0x00E5, "a", Mark::Ring}, {0x00C5, "A", Mark::Ring}, {0x016F, "u", Mark::Ring},
			{0x016E, "U", Mark::Ring},
			// caron
			{0x010D, "c", Mark::Caron}, {0x010C, "C", Mark::Caron}, {0x011B, "e", Mark::Caron},
			{0x011A, "E", Mark::Caron}, {0x0148, "n", Mark::Caron}, {0x0147, "N", Mark::Caron},
			{0x0159, "r", Mark::Caron}, {0x0158, "R", Mark::Caron}, {0x0161, "s", Mark::Caron},
			{0x0160, "S", Mark::Caron}, {0x017E, "z", Mark::Caron}, {0x017D, "Z", Mark::Caron},
			// double acute, breve, dot above
			{0x0151, "o", Mark::DoubleAcute}, {0x0150, "O", Mark::DoubleAcute},
			{0x0171, "u", Mark::DoubleAcute}, {0x0170, "U", Mark::DoubleAcute},
			{0x011F, "g", Mark::Breve}, {0x011E, "G", Mark::Breve},
			{0x017C, "z", Mark::DotAbove}, {0x017B, "Z", Mark::DotAbove}, {0x0130, "I", Mark::DotAbove},
			{0x0117, "e", Mark::DotAbove},
			// marks below, strokes, dotless i
			{0x00E7, "c", Mark::Cedilla}, {0x00C7, "C", Mark::Cedilla}, {0x015F, "s", Mark::Cedilla},
			{0x015E, "S", Mark::Cedilla}, {0x0105, "a", Mark::Ogonek}, {0x0104, "A", Mark::Ogonek},
			{0x0119, "e", Mark::Ogonek}, {0x0118, "E", Mark::Ogonek},
			{0x0142, "l", Mark::Stroke}, {0x0141, "L", Mark::Stroke}, {0x00F8, "o", Mark::Stroke},
			{0x00D8, "O", Mark::Stroke}, {0x0131, "i", Mark::Dotless},
			// invisible direction marks
			{0x200E, "", Mark::None}, {0x200F, "", Mark::None},
		};
		for (const auto& e : table)
		{
			if (e.cp == cp)
			{
				out = {e.base, e.mark};
				return true;
			}
		}
		return false;
	}

	// True when every character of text can be drawn with the ASCII font plus marks.
	inline bool CanDraw(const char* text)
	{
		for (auto p = text; *p;)
		{
			const auto cp = NextUtf8(p);
			Decomp d{};
			if (cp >= 0x80 && !Decompose(cp, d))
				return false;
		}
		return true;
	}

	// A glyph as a grid of palette indices, top row first; 0 is transparent.
	struct Glyph
	{
		int w = 0, h = 0;
		std::vector<uint8_t> px;

		Glyph() = default;
		Glyph(int w, int h) : w(w), h(h), px(static_cast<size_t>(w) * h, 0) {}
		uint8_t at(int x, int y) const { return x < 0 || y < 0 || x >= w || y >= h ? 0 : px[y * w + x]; }
		void set(int x, int y, uint8_t v) { if (x >= 0 && y >= 0 && x < w && y < h) px[y * w + x] = v; }
	};

	// Vertical metrics of the font, read from its own glyphs.
	struct Metrics
	{
		int capTop = 0;   // first row of capitals
		int xTop = 0;     // first row of lowercase letters without ascenders
		int baseline = 0; // last row of letters without descenders
	};

	inline int TopRow(const Glyph& g)
	{
		for (int y = 0; y < g.h; y++)
			for (int x = 0; x < g.w; x++)
				if (g.at(x, y)) return y;
		return -1;
	}

	inline int BottomRow(const Glyph& g)
	{
		for (int y = g.h - 1; y >= 0; y--)
			for (int x = 0; x < g.w; x++)
				if (g.at(x, y)) return y;
		return -1;
	}

	// Marks are drawn 4 rows tall above lowercase letters, 3 rows above capitals and
	// 3 rows below the baseline, one row under it. '#' is a dot.
	inline std::vector<std::string> MarkShape(Mark m)
	{
		switch (m)
		{
		case Mark::Acute: return {"..###", "..###", ".####", "####."};
		case Mark::Grave: return {"###..", "###..", "####.", ".####"};
		case Mark::Circumflex: return {"...##...", "..####..", ".##..##.", "##....##"};
		case Mark::Caron: return {"##....##", ".##..##.", "..####..", "...##..."};
		case Mark::Tilde: return {".###...##", "#########", "#########", "##...###."};
		case Mark::Diaeresis: return {".##...##.", "####.####", "####.####", ".##...##."};
		case Mark::Ring: return {".####.", "##..##", "##..##", ".####."};
		case Mark::DoubleAcute: return {"..###.###", ".###.###.", ".##..##..", "##..##..."};
		case Mark::Breve: return {"##....##", "##....##", ".######.", "..####.."};
		case Mark::DotAbove: return {".##.", "####", "####", ".##."};
		case Mark::Cedilla: return {"..##.", "...##", "####."};
		case Mark::Ogonek: return {".##.", "##..", ".###"};
		default: return {};
		}
	}

	inline bool IsAbove(Mark m)
	{
		return m != Mark::None && m != Mark::Cedilla && m != Mark::Ogonek && m != Mark::Stroke &&
			m != Mark::Dotless && m != Mark::Inverted;
	}

	// The 2x2 dot pattern of a glyph: the most common index of each (x%2, y%2) class.
	inline void DotPattern(const Glyph& g, uint8_t out[2][2])
	{
		for (int py = 0; py < 2; py++)
			for (int px = 0; px < 2; px++)
			{
				int counts[256]{};
				for (int y = py; y < g.h; y += 2)
					for (int x = px; x < g.w; x += 2)
						if (g.at(x, y)) counts[g.at(x, y)]++;
				int best = 0;
				for (int v = 1; v < 256; v++)
					if (counts[v] > counts[best]) best = v;
				out[py][px] = static_cast<uint8_t>(best);
			}
	}

	// Paints a mask with the dot pattern; mask pixels are non-zero.
	inline void Recolor(Glyph& g, const uint8_t pattern[2][2])
	{
		for (int y = 0; y < g.h; y++)
			for (int x = 0; x < g.w; x++)
				if (g.at(x, y))
				{
					auto v = pattern[y % 2][x % 2];
					g.set(x, y, v ? v : 1);
				}
	}

	// Builds the glyph for the ASCII letter baseChar (whose glyph is base) plus a mark.
	inline Glyph Compose(const Glyph& base, char baseChar, Mark mark, const Metrics& m)
	{
		const bool capital = baseChar >= 'A' && baseChar <= 'Z';
		uint8_t pattern[2][2];
		DotPattern(base, pattern);
		auto shape = MarkShape(mark);
		const int markW = shape.empty() ? 0 : static_cast<int>(shape[0].size());

		// Horizontal room: wide enough for the mark (or the stroke), base centred.
		int w = base.w;
		if (mark == Mark::Stroke && base.w < 8) w = 8;
		if (IsAbove(mark) || mark == Mark::Cedilla) w = std::max(w, markW);
		const int dx = (w - base.w) / 2;
		Glyph out(w, base.h);

		if (mark == Mark::Inverted)
		{
			// Upside down within the letter rows, then hanging below the baseline like ¡ ¿.
			const int span = m.baseline - m.capTop, drop = std::min(4, base.h - 1 - m.baseline);
			for (int y = m.capTop; y <= m.baseline; y++)
				for (int x = 0; x < base.w; x++)
					if (base.at(x, y))
						out.set(base.w - 1 - x + dx, m.capTop + span - (y - m.capTop) + drop, 1);
			Recolor(out, pattern);
			return out;
		}

		// Base letter; capitals with a mark on top are drawn shorter to make room.
		const bool squash = capital && IsAbove(mark);
		const int newTop = m.capTop + 4;
		for (int y = 0; y < base.h; y++)
			for (int x = 0; x < base.w; x++)
			{
				if (!base.at(x, y)) continue;
				if (!capital && (IsAbove(mark) || mark == Mark::Dotless) && y < m.xTop)
					continue; // the mark replaces the dot of i
				int ny = y;
				if (squash && y >= m.capTop && y <= m.baseline)
					ny = newTop + (y - m.capTop) * (m.baseline - newTop) / (m.baseline - m.capTop);
				out.set(x + dx, ny, 1);
			}
		if (squash)
		{
			// Rows removed by the squash may leave gaps; fill a row from the one above when
			// both neighbours are set (keeps vertical strokes continuous).
			for (int y = newTop + 1; y < m.baseline; y++)
				for (int x = 0; x < w; x++)
					if (!out.at(x, y) && out.at(x, y - 1) && out.at(x, y + 1)) out.set(x, y, 1);
		}

		// Horizontal extent of the letter body, to centre the mark on it.
		int left = w, right = -1;
		for (int y = 0; y < out.h; y++)
			for (int x = 0; x < w; x++)
				if (out.at(x, y)) { left = std::min(left, x); right = std::max(right, x); }
		if (right < 0) { left = 0; right = w - 1; }

		if (IsAbove(mark))
		{
			auto rows = shape;
			int top;
			if (capital)
			{
				rows.erase(rows.begin() + 1); // 3 rows above capitals
				top = m.capTop;
			}
			else
			{
				top = m.xTop - 1 - static_cast<int>(rows.size());
			}
			const int x0 = left + (right - left + 1 - markW + 1) / 2;
			for (int r = 0; r < static_cast<int>(rows.size()); r++)
				for (int c = 0; c < markW; c++)
					if (rows[r][c] == '#') out.set(x0 + c, top + r, 1);
		}
		else if (mark == Mark::Cedilla || mark == Mark::Ogonek)
		{
			const int top = m.baseline + 2;
			const int x0 = mark == Mark::Ogonek
				               ? right - markW + 1
				               : left + (right - left + 1 - markW + 1) / 2;
			for (int r = 0; r < static_cast<int>(shape.size()); r++)
				for (int c = 0; c < markW; c++)
					if (shape[r][c] == '#') out.set(x0 + c, top + r, 1);
		}
		else if (mark == Mark::Stroke)
		{
			// A slash from lower left to upper right: short across the stem of l/L,
			// corner to corner across o/O.
			int y0, y1;
			if (baseChar == 'l' || baseChar == 'L')
			{
				y0 = (m.capTop + m.baseline) / 2 + 3;
				y1 = y0 - 6;
			}
			else
			{
				y0 = m.baseline + 1;
				y1 = (capital ? m.capTop : m.xTop) - 1;
			}
			for (int x = 0; x < w; x++)
			{
				const int y = y0 + (y1 - y0) * x / std::max(1, w - 1);
				out.set(x, y, 1);
				out.set(x, y + 1, 1);
			}
		}

		Recolor(out, pattern);
		return out;
	}
}
