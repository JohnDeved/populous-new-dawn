#include "../interface/camera.h"
#include "../records/state.h"
#include "math.h"

/** Multiply, and shift back to the scale of a matrix. */
static i32 scaled(i32 a, i32 b) { return a * b >> 14; }

// 0042a070
GAME_FUNCTION void set_identity_matrix(Matrix3x3 *matrix) {
  *matrix = {{{matrix_one, 0, 0}, {0, matrix_one, 0}, {0, 0, matrix_one}}};
}

// 0047f7b0
/** `out` must not be one of the other two. */
GAME_FUNCTION void multiply_matrices(Matrix3x3 *out, const Matrix3x3 *left, const Matrix3x3 *right) {
  for (int row = 0; row < 3; row++) {
    const i32 *const from = left->rows[row];
    for (int column = 0; column < 3; column++) {
      const i32 sum =
          from[0] * right->rows[0][column] + from[1] * right->rows[1][column] + from[2] * right->rows[2][column];
      out->rows[row][column] = sum >> 14;
    }
  }
}

// 0047f750
/** Without the shift back, so the result is 0x4000 times too large. */
GAME_FUNCTION void multiply_matrix_vector(i32 *out, const Matrix3x3 *matrix, const i32 *vector) {
  for (int i = 0; i < 3; i++) {
    const i32 *const row = matrix->rows[i];
    out[i] = row[0] * vector[0] + row[1] * vector[1] + row[2] * vector[2];
  }
}

static void turn_by(Matrix3x3 &matrix, const Matrix3x3 &rotation) {
  const Matrix3x3 before = matrix;
  multiply_matrices(&matrix, &rotation, &before);
}

// 0047f930
/** Tilt. */
GAME_FUNCTION void rotate_matrix_x(u16 angle, Matrix3x3 *matrix) {
  const i32 s = sine(angle) >> 2, c = cosine(angle) >> 2;
  turn_by(*matrix, {{{matrix_one, 0, 0}, {0, c, -s}, {0, s, c}}});
}

// 0047f9b0
/** Heading, around the axis that points up. */
GAME_FUNCTION void rotate_matrix_y(u16 angle, Matrix3x3 *matrix) {
  const i32 s = sine(angle) >> 2, c = cosine(angle) >> 2;
  turn_by(*matrix, {{{c, 0, s}, {0, matrix_one, 0}, {-s, 0, c}}});
}

// 0047fa30
/** Roll. */
GAME_FUNCTION void rotate_matrix_z(u16 angle, Matrix3x3 *matrix) {
  const i32 s = sine(angle) >> 2, c = cosine(angle) >> 2;
  turn_by(*matrix, {{{c, -s, 0}, {s, c, 0}, {0, 0, matrix_one}}});
}

/** Rotation around any line through the middle. `axis` has the length 1.0. */
static Matrix3x3 rotation_around(const i32 *axis, u16 angle) {
  const i32 s = sine(angle) >> 2, c = cosine(angle) >> 2;
  const i32 x = axis[0], y = axis[1], z = axis[2];
  const i32 xx = scaled(x, x), yy = scaled(y, y), zz = scaled(z, z);
  const i32 xy = scaled(scaled(x, y), matrix_one - c), xz = scaled(scaled(x, z), matrix_one - c),
            yz = scaled(scaled(y, z), matrix_one - c);
  const i32 xs = scaled(x, s), ys = scaled(y, s), zs = scaled(z, s);
  return {{{scaled(matrix_one - xx, c) + xx, xy - zs, xz + ys},
           {zs + xy, scaled(matrix_one - yy, c) + yy, yz - xs},
           {xz - ys, yz + xs, scaled(matrix_one - zz, c) + zz}}};
}

static void turn_row(i32 *row, const Matrix3x3 &rotation) {
  const i32 before[3] = {row[0], row[1], row[2]};
  i32 after[3];
  multiply_matrix_vector(after, &rotation, before);
  for (int i = 0; i < 3; i++) row[i] = after[i] >> 14;
}

/** Give a row the length 1.0. */
static void normalise(i32 *row) {
  const i32 length = isqrt(row[0] * row[0] + row[1] * row[1] + row[2] * row[2]);
  for (int i = 0; i < 3; i++) row[i] = (row[i] << 14) / length;
}

/** The row at right angles to two others. */
static void set_cross_product(i32 *out, const i32 *a, const i32 *b) {
  out[0] = (a[1] * b[2] - a[2] * b[1]) >> 14;
  out[1] = (a[2] * b[0] - a[0] * b[2]) >> 14;
  out[2] = (a[0] * b[1] - a[1] * b[0]) >> 14;
  normalise(out);
}

// 0047fab0
/** Turn a matrix around one of its own rows, and make its rows straight again. */
GAME_FUNCTION void rotate_basis(Matrix3x3 *matrix, u16 angle, Axis axis) {
  i32(&rows)[3][3] = matrix->rows;
  const Matrix3x3 rotation = rotation_around(rows[i32(axis) - 1], angle);
  turn_row(rows[axis == Axis::x ? 1 : 0], rotation);
  turn_row(rows[axis == Axis::z ? 1 : 2], rotation);

  // Many small turns would bend the rows. So two of them follow from the others
  normalise(rows[2]);
  set_cross_product(rows[1], rows[2], rows[0]);
  set_cross_product(rows[0], rows[1], rows[2]);
}

// 0047f480
/** Point the camera of the player where its heading and pitch say. */
GAME_FUNCTION void set_player_transform_matrix() {
  Tribe &tribe = tribe_of(player_tribe);
  const Object *const armageddon = game_state.armageddon;
  if (game_state.has(GameFlag::final_battle) && armageddon && armageddon->effect.camera_turn != 0)
    turn_camera(armageddon->effect.camera_turn, 0);
  tribe.camera_pitch = current_view.pitch;
  tribe.camera_scale = current_view.scale;
  set_identity_matrix(&tribe.camera_rotation);
  rotate_basis(&tribe.camera_rotation, tribe.camera_angle, Axis::y);
  rotate_basis(&tribe.camera_rotation, -tribe.camera_pitch, Axis::x);
}
