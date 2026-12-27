// Angles, roots and matrices.
#pragma once
#include "records/matrices.h"

/** The two axes of a matrix that turn, and the one they turn around, for rotate_basis. */
enum class Axis : i8 { x = 1, y, z };

extern "C" {
  /** Angle of a direction, 0 to 2047. 0 points to -y and 512 to +x, so callers pass dx and -dy. */
  u16 calc_angle(i32 x, i32 y);
  /** Place of one of `steps` points on a circle, from its middle. */
  void circle_point(i32 radius, i32 steps, i32 index, i32 *x, i32 *y);
  /** Square root, rounded down. */
  u32 isqrt(u32 number);

  void set_identity_matrix(Matrix3x3 *matrix);
  /** `out` must not be one of the other two. */
  void multiply_matrices(Matrix3x3 *out, const Matrix3x3 *left, const Matrix3x3 *right);
  /** Without the shift back, so the result is 0x4000 times too large. */
  void multiply_matrix_vector(i32 *out, const Matrix3x3 *matrix, const i32 *vector);
  /** Tilt. */
  void rotate_matrix_x(u16 angle, Matrix3x3 *matrix);
  /** Heading, around the axis that points up. */
  void rotate_matrix_y(u16 angle, Matrix3x3 *matrix);
  /** Roll. */
  void rotate_matrix_z(u16 angle, Matrix3x3 *matrix);
  /** Turn a matrix around one of its own rows, and make its rows straight again. */
  void rotate_basis(Matrix3x3 *matrix, u16 angle, Axis axis);
  /** Point the camera of the player where its heading and pitch say. */
  void set_player_transform_matrix();
}
