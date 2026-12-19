#pragma once
#include "gdrv.h"

struct scoreStruct
{
	int Score;
	bool DirtyFlag;
	gdrv_bitmap8* BackgroundBmp;
	int OffsetX;
	int OffsetY;
	int Width;
	int Height;
	gdrv_bitmap8* CharBmp[10];
};

struct score_msg_font_type
{
	int GapWidth;
	int Height;
	// 32..127: the font's ASCII glyphs. 128..255 (web only): accented letters composed
	// on demand from them, see score::msg_font_text.
	gdrv_bitmap8* Chars[256]{};
	std::map<uint32_t, unsigned char> ExtraSlots{};
	std::vector<gdrv_bitmap8*> OwnedChars{};

	~score_msg_font_type()
	{
		for (auto bmp : OwnedChars)
			delete bmp;
	}
};


class score
{
public:
	static score_msg_font_type* msg_fontp;
	static int init();
	static scoreStruct* create(LPCSTR fieldName, gdrv_bitmap8* renderBgBmp);
	static scoreStruct* dup(scoreStruct* score, int scoreIndex);
	static void load_msg_font(LPCSTR lpName);
	static void unload_msg_font();
	static bool msg_font_can_draw_language();
	static std::string msg_font_text(const char* text);
	static void erase(scoreStruct* score, int blitFlag);
	static void set(scoreStruct* score, int value);
	static void update(scoreStruct* score);
	static void string_format(int score, char* str);
};
