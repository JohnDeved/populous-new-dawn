#include "../original.h"

// 00511340
/* Set up a swamp and remove the tribe's oldest when it has more than 29 */

void init_swamp(T_object *object)

{
  T_object *poVar1;
  uint uVar2;
  uint uVar3;
  T_object *poVar4;
  int iVar5;
  int iVar6;

  if ((object->flags2 & 0x100000) == 0) {
    empty_unit_function(object);
    object->state = 0x13;
    init_object_state(object);
  }
  object->draw_type = 0x34;
  object->render_flags = object->render_flags & 0xffef;
  *(undefined2 *)&object->field_0x6c = 32000;
  uVar3 = game_state.random * 0x24a1 + 0x24df;
  uVar2 = uVar3 >> 0xd;
  game_state.random = uVar2 | uVar3 * 0x80000;
  iVar5 = 0;
  poVar4 = (T_object *)0x0;
  object->field_0x72 = (byte)uVar2 & 3;
  iVar6 = 0xfffffff;
  for (poVar1 = swamps; poVar1 != (T_object *)0x0; poVar1 = poVar1->next_in_list) {
    if (poVar1->tribe == object->tribe) {
      iVar5 = iVar5 + 1;
      if (*(short *)&poVar1->field_0x6c < iVar6) {
        poVar4 = poVar1;
        iVar6 = (int)*(short *)&poVar1->field_0x6c;
      }
    }
  }
  if (0x1d < iVar5) {
    delete_object(poVar4);
  }
  return;
}
