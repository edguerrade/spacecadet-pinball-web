// The physics regression compares desktop (glibc) with web (musl). Their
// rand() implementations differ, so test builds use this portable generator.
#include <cassert>
#include <climits>
#include <cstdio>
#include "test_rand.h"

int main()
{
	scp::TestSrand(1);
	int first[5];
	for (int& v : first)
	{
		v = scp::TestRand();
		assert(v >= 0 && v <= 0x7fffffff);
	}
	// Same seed, same sequence.
	scp::TestSrand(1);
	for (int v : first)
		assert(scp::TestRand() == v);
	// Values are spread, not constant.
	assert(first[0] != first[1] || first[1] != first[2]);
	// Covers the upper half of the range (RandFloat divides by RAND_MAX).
	scp::TestSrand(1);
	bool high = false;
	for (int i = 0; i < 100; i++)
		high = high || scp::TestRand() > 0x40000000;
	assert(high);
	std::puts("test_rand: ok");
	return 0;
}
