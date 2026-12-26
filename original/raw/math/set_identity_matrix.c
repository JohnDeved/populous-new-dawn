#include "../original.h"

// 0042a070
/* Set a matrix to identity; 1.0 is 0x4000 */

void set_identity_matrix(T_matrix3x3 *param_1)

{
  param_1->a0 = 0x4000;
  param_1->b0 = 0;
  param_1->c0 = 0;
  param_1->a1 = 0;
  param_1->b1 = 0x4000;
  param_1->c1 = 0;
  param_1->a2 = 0;
  param_1->b2 = 0;
  param_1->c2 = 0x4000;
  return;
}
