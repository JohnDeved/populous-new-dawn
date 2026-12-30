// Matrices, sines and cosines in whole numbers.
#pragma once
#include "records/basics.h"

/** What 1.0 is in a matrix. */
constexpr i32 matrix_one = 1 << 14;

struct Matrix3x3 {
  i32 rows[3][3];
};
static_assert(sizeof(Matrix3x3) == 0x24);

extern "C" {
  // A full circle, 1.0 is 65536. cosine_table begins a quarter later in the same table
  extern i32 sine_table[2048];
  extern i32 cosine_table[2048];
  extern i16 angles_by_ratio[257];  // angle of a slope of n / 256
}

inline i32 sine(u32 angle) { return sine_table[angle & 2047]; }
inline i32 cosine(u32 angle) { return cosine_table[angle & 2047]; }
