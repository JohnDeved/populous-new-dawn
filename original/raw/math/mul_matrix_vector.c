#include "../original.h"

// 0047f750
/* Multiply a matrix by a vector without the shift back to fixed point */

void mul_matrix_vector(int *out,T_matrix3x3 *matrix,int *vector)

{
  *out = matrix->a1 * vector[1] + matrix->a2 * vector[2] + *vector * matrix->a0;
  out[1] = matrix->b2 * vector[2] + matrix->b0 * *vector + matrix->b1 * vector[1];
  out[2] = matrix->c1 * vector[1] + matrix->c2 * vector[2] + matrix->c0 * *vector;
  return;
}
