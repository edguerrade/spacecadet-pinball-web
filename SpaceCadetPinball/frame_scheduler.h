#pragma once

// Fixed-step accumulator for driving physics from a variable-rate frame callback
// (browser requestAnimationFrame). Physics always advances in steps of StepMs().
// Backlog beyond maxSteps is dropped so the game never "catches up" after a stall.
class FrameScheduler
{
public:
	explicit FrameScheduler(double stepMs, int maxSteps = 4)
		: stepMs_(stepMs), maxSteps_(maxSteps)
	{
	}

	int Advance(double elapsedMs)
	{
		if (elapsedMs > 0)
			accumulatorMs_ += elapsedMs;

		auto steps = 0;
		while (accumulatorMs_ >= stepMs_ && steps < maxSteps_)
		{
			accumulatorMs_ -= stepMs_;
			steps++;
		}
		if (steps == maxSteps_ && accumulatorMs_ >= stepMs_)
			accumulatorMs_ = 0;
		return steps;
	}

	void Reset() { accumulatorMs_ = 0; }
	double StepMs() const { return stepMs_; }
	void SetStepMs(double stepMs) { stepMs_ = stepMs; }

private:
	double stepMs_;
	int maxSteps_;
	double accumulatorMs_ = 0;
};
