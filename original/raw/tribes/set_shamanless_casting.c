#include "../original.h"

// 0041c0b0
/* Remove a tribe's Shaman and let it cast from anywhere without her (tribe flag 0x80000), or end
   that */

void set_shamanless_casting(T_tribe *tribe,char param_2)

{
  uint uVar1;
  T_person *ppVar2;
  T_object *poVar3;

  if (param_2 == '\0') {
    tribe->flags = tribe->flags & 0xfff7ffff;
  }
  else {
    uVar1 = tribe->flags;
    ppVar2 = tribe->shaman;
    tribe->flags = uVar1 | 0x80000;
    if (ppVar2 != (T_person *)0x0) {
      if ((uVar1 & 2) != 0) {
        delete_object(ppVar2);
        return;
      }
      ppVar2->flags4 = ppVar2->flags4 | 0x1000;
      poVar3 = create_object(7,0x3a,tribe->index,(T_position *)&tribe->shaman->x);
      if (poVar3 != (T_object *)0x0) {
        *(undefined2 *)&poVar3->field_0x6c = 0x40;
        return;
      }
    }
  }
  return;
}
