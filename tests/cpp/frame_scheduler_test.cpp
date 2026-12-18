// Tests for FrameScheduler (fixed-step physics accumulator used by the web main loop).
#include "frame_scheduler.h"
#include <cassert>
#include <cstdio>

static void accumulates_and_returns_whole_steps()
{
	FrameScheduler s(1000.0 / 120);
	assert(s.Advance(16.67) == 2);
	assert(s.Advance(4.0) == 0);
	assert(s.Advance(4.33) == 1); // 0.0033 + 4.0 + 4.33 >= 8.333
}

static void caps_steps_and_drops_backlog()
{
	FrameScheduler s(1000.0 / 120);
	assert(s.Advance(5000) == 4);
	assert(s.Advance(0) == 0);
}

static void reset_clears_accumulator()
{
	FrameScheduler s(1000.0 / 120);
	s.Advance(8.0);
	s.Reset();
	assert(s.Advance(1.0) == 0);
}

static void negative_elapsed_is_ignored()
{
	FrameScheduler s(10.0);
	assert(s.Advance(-50) == 0);
	assert(s.Advance(10.0) == 1);
}

int main()
{
	accumulates_and_returns_whole_steps();
	caps_steps_and_drops_backlog();
	reset_clears_accumulator();
	negative_elapsed_is_ignored();
	std::puts("frame_scheduler_test: OK");
	return 0;
}
