#pragma once
#include <cstdint>

// Portable rand() replacement, used only by SCP_TEST_HOOKS builds so that the
// physics regression gives the same sequence on glibc (desktop) and musl (web).
// Returns values in [0, 0x7fffffff], the RAND_MAX of both C libraries.
namespace scp
{
	inline uint64_t& TestRandState()
	{
		static uint64_t state = 1;
		return state;
	}

	inline void TestSrand(unsigned seed)
	{
		TestRandState() = seed;
	}

	inline int TestRand()
	{
		auto& state = TestRandState();
		state = state * 6364136223846793005ULL + 1442695040888963407ULL;
		return static_cast<int>((state >> 33) & 0x7fffffff);
	}
}
