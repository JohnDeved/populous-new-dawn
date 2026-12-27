#include "../original.h"

// 004fbfa0
/* First Stone Head in an object's cell that is neither removed nor sinking */

T_object * find_stone_head_in_cell(T_object *object,byte on_map_only)

{
  undefined2 uVar1;
  undefined2 uVar2;
  T_object *poVar3;
  T_object *poVar4;
  ushort uStack_2;

  uVar1 = object->x;
  uVar2 = object->y;
  poVar4 = (T_object *)0x0;
  poVar3 = stone_heads;
  if (stone_heads != (T_object *)0x0) {
    while( true ) {
      poVar4 = poVar3;
      if (((((poVar4->flags2 & 1) == 0) && (poVar4->state != 0xc)) &&
          ((on_map_only == 0 || ((poVar4->flags2 & 0x20000) != 0)))) &&
         ((((poVar4->x ^ uVar1) & 0xfe00) == 0 && (((poVar4->y ^ uVar2) & 0xfe00) == 0)))) break;
      poVar3 = poVar4->next_in_list;
      if (poVar4->next_in_list == (T_object *)0x0) {
        return (T_object *)0x0;
      }
    }
  }
  return poVar4;
}
