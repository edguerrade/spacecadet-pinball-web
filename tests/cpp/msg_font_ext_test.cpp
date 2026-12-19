// Tests for the accented letters composed from the panel's ASCII bitmap font.
#include "msg_font_ext.h"
#include <cassert>
#include <cstdio>
#include <cstring>

using namespace msgfont;

// A synthetic font with the real one's metrics: capitals in rows 0-16, lowercase
// x-height from row 5, 22 rows tall, 2x2 dot pattern {100,48 / 48,55}.
static Metrics MakeMetrics() { Metrics m; m.capTop = 0; m.xTop = 5; m.baseline = 16; return m; }
static const Metrics M = MakeMetrics();

static Glyph Box(int w, int top, int bottom)
{
	Glyph g(w, 22);
	const uint8_t pat[2][2] = {{100, 48}, {48, 55}};
	for (int y = top; y <= bottom; y++)
		for (int x = 0; x < w; x++)
			g.set(x, y, pat[y % 2][x % 2]);
	return g;
}

static int CountRows(const Glyph& g, int from, int to)
{
	int n = 0;
	for (int y = from; y <= to; y++)
		for (int x = 0; x < g.w; x++)
			if (g.at(x, y)) { n++; break; }
	return n;
}

static void utf8_is_decoded()
{
	const char* p = "a\xC3\xB3\xC2\xA1\xC5\x91";
	assert(NextUtf8(p) == 'a');
	assert(NextUtf8(p) == 0xF3);  // ó
	assert(NextUtf8(p) == 0xA1);  // ¡
	assert(NextUtf8(p) == 0x151); // ő
	assert(*p == 0);
}

static void spanish_letters_decompose()
{
	Decomp d{};
	assert(Decompose(0xF3, d) && !strcmp(d.base, "o") && d.mark == Mark::Acute);
	assert(Decompose(0xF1, d) && !strcmp(d.base, "n") && d.mark == Mark::Tilde);
	assert(Decompose(0xBF, d) && !strcmp(d.base, "?") && d.mark == Mark::Inverted);
	assert(Decompose(0xD3, d) && !strcmp(d.base, "O") && d.mark == Mark::Acute);
	assert(!Decompose(0x3B1, d)); // Greek alpha: not drawable
}

static void can_draw_latin_but_not_greek()
{
	assert(CanDraw("Esperando implementaci\xC3\xB3n"));
	assert(CanDraw("\xC2\xBF" "Borrar?"));
	assert(!CanDraw("\xCE\xB1"));
}

static void lowercase_mark_sits_above_the_x_height_and_keeps_the_letter()
{
	auto a = Box(13, 5, 16);
	auto g = Compose(a, 'a', Mark::Acute, M);
	assert(g.w == 13 && g.h == 22);
	assert(CountRows(g, 0, 3) == 4); // mark rows
	assert(CountRows(g, 4, 4) == 0); // gap
	for (int y = 5; y <= 16; y++)    // letter untouched
		for (int x = 0; x < 13; x++)
			assert(g.at(x, y) == a.at(x, y));
}

static void mark_uses_the_font_dot_pattern()
{
	auto g = Compose(Box(13, 5, 16), 'a', Mark::Diaeresis, M);
	for (int y = 0; y < 4; y++)
		for (int x = 0; x < g.w; x++)
			if (g.at(x, y))
			{
				const uint8_t pat[2][2] = {{100, 48}, {48, 55}};
				assert(g.at(x, y) == pat[y % 2][x % 2]);
			}
}

static void i_loses_its_dot_under_the_accent_and_narrow_letters_widen()
{
	auto i = Box(4, 5, 16);
	for (int y = 0; y < 4; y++) i.set(1, y, 100); // the dot
	auto g = Compose(i, 'i', Mark::Acute, M);
	assert(g.w == 5); // acute is 5 wide
	assert(CountRows(g, 0, 3) == 4);
	auto dotless = Compose(i, 'i', Mark::Dotless, M);
	assert(CountRows(dotless, 0, 4) == 0);
}

static void capitals_get_shorter_with_a_three_row_mark_on_top()
{
	auto o = Box(12, 0, 16);
	auto g = Compose(o, 'O', Mark::Acute, M);
	assert(CountRows(g, 0, 2) == 3);  // mark
	assert(CountRows(g, 3, 3) == 0);  // gap
	assert(CountRows(g, 4, 16) == 13); // squashed letter, same baseline
	assert(CountRows(g, 17, 21) == 0);
}

static void marks_below_sit_under_the_baseline()
{
	auto g = Compose(Box(7, 5, 16), 'c', Mark::Cedilla, M);
	assert(CountRows(g, 17, 17) == 0); // one row of space under the letter
	assert(CountRows(g, 18, 20) == 3);
	assert(CountRows(g, 0, 4) == 0);
}

static void inverted_marks_are_upside_down_and_hang_below_the_baseline()
{
	auto bang = Box(5, 0, 11); // bar
	for (int y = 13; y <= 16; y++) bang.set(2, y, 100); // dot
	auto g = Compose(bang, '!', Mark::Inverted, M);
	// The dot is now on top (rows 4-7) and the bar ends below the baseline (row 20).
	assert(CountRows(g, 4, 7) == 4);
	assert(CountRows(g, 0, 3) == 0);
	assert(g.at(0, 20) != 0);
	assert(g.at(0, 5) == 0); // only the dot column at the top
}

static void stroke_crosses_l()
{
	auto l = Box(4, 0, 16);
	auto g = Compose(l, 'l', Mark::Stroke, M);
	assert(g.w == 8);
	int outside = 0; // stroke pixels left of the stem
	for (int y = 0; y < 22; y++)
		if (g.at(0, y)) outside++;
	assert(outside > 0);
}

int main()
{
	utf8_is_decoded();
	spanish_letters_decompose();
	can_draw_latin_but_not_greek();
	lowercase_mark_sits_above_the_x_height_and_keeps_the_letter();
	mark_uses_the_font_dot_pattern();
	i_loses_its_dot_under_the_accent_and_narrow_letters_widen();
	capitals_get_shorter_with_a_three_row_mark_on_top();
	marks_below_sit_under_the_baseline();
	inverted_marks_are_upside_down_and_hang_below_the_baseline();
	stroke_crosses_l();
	std::puts("msg_font_ext_test: OK");
	return 0;
}
