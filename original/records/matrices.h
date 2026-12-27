// Matrices, sines and cosines in whole numbers.
#pragma once
#include "basics.h"

/** What 1.0 is in a matrix. */
constexpr i32 matrix_one = 1 << 14;

struct Matrix3x3 {
  i32 rows[3][3];
};
static_assert(sizeof(Matrix3x3) == 0x24);

extern "C" {
  // A full circle, 1.0 is 65536. maybe_cos lies a quarter behind maybe_sin in the same table
  extern const i32 maybe_sin[2048];
  extern const i32 maybe_cos[2048];
}

inline i32 sine(u32 angle) { return maybe_sin[angle & 2047]; }
inline i32 cosine(u32 angle) { return maybe_cos[angle & 2047]; }
