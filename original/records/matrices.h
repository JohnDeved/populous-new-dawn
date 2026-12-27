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
  // A full circle, 1.0 is 65536. cosine_table lies a quarter behind sine_table in the same table
  extern const i32 sine_table[2048];
  extern const i32 cosine_table[2048];
}

inline i32 sine(u32 angle) { return sine_table[angle & 2047]; }
inline i32 cosine(u32 angle) { return cosine_table[angle & 2047]; }
