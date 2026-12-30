#include "../original.h"

// 00436db0
/* Every turn: cancel orders whose target or guard cell is gone; also checks staged orders */

void cancel_invalid_orders(void)

{
  T_object *poVar1;
  char cVar2;
  byte *pbVar3;
  T_object *poVar4;
  T_order *poVar5;
  int iVar6;
  int iVar7;
  undefined2 local_a;
  struct __attribute__((packed)) { int local_8; undefined1 local_4[4]; } frame_8;

  poVar5 = game_state.orders;
  iVar7 = (int)(short)game_state.order_count;
  do {
    if (iVar7 == 0) {
      frame_8.local_8 = 4;
      iVar7 = 0x89d1c8;
      do {
        if (*(char *)(iVar7 + 0x8bf) != '\0') {
          iVar6 = (int)*(char *)(iVar7 + 0x8bf);
          pbVar3 = (byte *)(iVar7 + 0x8c1);
          if (0 < iVar6) {
            do {
              if (((order_types[*pbVar3].flags & 0x246) != 0) && ((pbVar3[1] & 1) == 0)) {
                poVar4 = (T_object *)0x0;
                if ((*(ushort *)(pbVar3 + 6) != 0) &&
                   ((poVar1 = object_by_id[*(ushort *)(pbVar3 + 6)], (poVar1->flags2 & 1) == 0 &&
                    (poVar1->class != 0)))) {
                  poVar4 = poVar1;
                }
                if (poVar4 == (T_object *)0x0) {
                  pbVar3[1] = pbVar3[1] | 1;
                }
              }
              if (*pbVar3 == 0x1a) {
                pbVar3[1] = pbVar3[1] | 1;
              }
              pbVar3 = pbVar3 + 10;
              iVar6 = iVar6 + -1;
            } while (iVar6 != 0);
          }
        }
        iVar7 = iVar7 + 0xc65;
        frame_8.local_8 = frame_8.local_8 + -1;
      } while (frame_8.local_8 != 0);
      return;
    }
    if (poVar5->references != 0) {
      iVar7 = iVar7 + -1;
      if (((order_types[poVar5->command].flags & 0x246) != 0) && ((poVar5->flags & 1) == 0)) {
        poVar4 = (T_object *)0x0;
        if ((poVar5->a != 0) &&
           ((poVar1 = object_by_id[poVar5->a], (poVar1->flags2 & 1) == 0 && (poVar1->class != 0))))
        {
          poVar4 = poVar1;
        }
        if (poVar4 == (T_object *)0x0) {
          poVar5->flags = poVar5->flags | 1;
        }
      }
      if ((poVar5->flags & 1) == 0) {
        switch(poVar5->command) {
        case 0xb:
        case 0x19:
          order_target_position(poVar5,frame_8.local_4);
          cVar2 = guard_cell_valid(frame_8.local_4);
          if (cVar2 == '\0') {
            poVar5->flags = poVar5->flags | 1;
            order_target_position(poVar5,&frame_8.local_8);
            local_a = CONCAT11((char)((uint)frame_8.local_8 >> 0x18),(char)((uint)frame_8.local_8 >> 8));
            for (poVar4 = object_by_id
                          [(short)(&game_state.cells[0].first_object)
                                  [((local_a & 0xfe) * 2 | local_a & 0xfe00) * 2]];
                poVar4 != (T_object *)0x0; poVar4 = object_by_id[poVar4->cell_next]) {
              if ((poVar4->class == 10) && (poVar4->model == 0x10)) {
                delete_object(poVar4);
              }
            }
          }
          break;
        case 0x1a:
sw_00436e4a_caseD_1a:
          poVar5->flags = poVar5->flags | 1;
          break;
        case 0x1b:
          if (object_by_id[poVar5->a]->state == 0xc) goto sw_00436e4a_caseD_1a;
        }
      }
    }
    poVar5 = poVar5 + 1;
  } while( true );
}
