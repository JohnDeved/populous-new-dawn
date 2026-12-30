#include "../original.h"

// 004851e0
/* Turn file positions in trigger links into object numbers and attach Stone Heads */

void link_level_triggers(void)

{
  byte bVar1;
  T_object *poVar2;
  bool bVar3;
  int iVar4;
  ushort *puVar5;
  T_object *poVar6;

  poVar2 = objects_active;
  do {
    if (poVar2 == (T_object *)0x0) {
      return;
    }
    if ((poVar2->class == 6) && (poVar2->model == 6)) {
      bVar1 = poVar2->field_0x6d;
      puVar5 = (ushort *)&poVar2->field_0x72;
      iVar4 = 10;
      poVar2->field_0x6d = bVar1 & 0xef;
      poVar2->field_0x6d = bVar1 & 0xcf;
      do {
        if ((T_object *)(uint)*puVar5 != (T_object *)0x0) {
          bVar3 = false;
          for (poVar6 = objects_active; poVar6 != (T_object *)0x0; poVar6 = poVar6->next) {
            if (poVar6->next_in_list == (T_object *)(uint)*puVar5) {
              bVar3 = true;
              break;
            }
          }
          if (bVar3) {
            *puVar5 = poVar6->id;
            if ((poVar6->class == 6) && (poVar6->model == 2)) {
              if (poVar6->field_0x80 == '\x03') {
                poVar2->field_0x6d = poVar2->field_0x6d | 0x20;
              }
              else if (poVar6->field_0x80 == '\x01') {
                poVar2->field_0x6d = poVar2->field_0x6d | 0x10;
              }
            }
          }
          else {
            *puVar5 = 0;
          }
        }
        puVar5 = puVar5 + 1;
        iVar4 = iVar4 + -1;
      } while (iVar4 != 0);
      poVar6 = objects_active;
      if (objects_active != (T_object *)0x0) {
        do {
          if ((((poVar6->class == 5) && (poVar6->model == 9)) &&
              (((poVar2->x ^ poVar6->x) & 0xfe00) == 0)) &&
             (((poVar2->y ^ poVar6->y) & 0xfe00) == 0)) break;
          poVar6 = poVar6->next;
        } while (poVar6 != (T_object *)0x0);
        if (poVar6 != (T_object *)0x0) {
          update_stone_head(poVar2,poVar6,0,1);
        }
      }
    }
    poVar2 = poVar2->next;
  } while( true );
}
