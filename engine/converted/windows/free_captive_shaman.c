#include "../original.h"

// 004f1b90
/* Command 1203: let Blue reincarnate again and give the Shaman her start order */

void free_captive_shaman(T_tribe *param_1)

{
  param_1->flags = param_1->flags & 0xfffeffff;
  order_shaman_start(param_1);
  return;
}
