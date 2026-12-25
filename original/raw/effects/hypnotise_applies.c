#include "../original.h"

// 0050eab0
/* Test whether Hypnotise applies to a person */

undefined1 hypnotise_applies(char param_1,T_building *building)

{
  byte bVar1;
  undefined1 uVar2;

  uVar2 = 0;
  if (((((building->class == 1) && (bVar1 = building->model, bVar1 != 7)) && (bVar1 != 8)) &&
      ((bVar1 != 1 && ((building->flags4 & 0x1000) == 0)))) &&
     ((building->tribe != param_1 ||
      (((building->flags4 & 0x4000) != 0 && (building->queue_from == 0)))))) {
    uVar2 = 1;
  }
  return uVar2;
}
