#include "../original.h"

// 0041cc20
/* Send a whole tribe at the local player's Shaman, or at her tribe when she is dead */

void order_forced_attack(T_tribe *tribe)

{
  T_person *person;
  T_person *ppVar1;
  T_building *building;
  T_person *ppVar2;
  bool bVar3;
  ushort order_index;
  int iVar4;
  byte command;
  uint local_4;

  person = tribe->people;
  bVar3 = true;
  ppVar1 = game_state.tribes[player_tribe].shaman;
  order_index = 0;
  do {
    if ((person == (T_person *)0x0) || (!bVar3)) {
      return;
    }
    if ((0 < person->life) && ((person_state_types[person->state].flags & 0x2000) == 0)) {
      if (order_index == 0) {
        order_index = allocate_person_order();
        if (order_index != 0) {
          if (ppVar1 == (T_person *)0x0) {
            tribe->flags2 = tribe->flags2 & 0xffffff7f;
            iVar4 = (int)player_tribe;
            command = 3;
            building = game_state.tribes[iVar4].buildings;
            if (building == (T_building *)0x0) {
              ppVar2 = game_state.tribes[iVar4].people;
              if (ppVar2 == (T_person *)0x0) {
                if ((game_state.tribes[iVar4].flags & 0x10000) == 0) {
                  PART(local_4,0,2) = tribe->start_x;
                  PART(local_4,2,2) = tribe->start_y;
                }
                else {
                  bVar3 = false;
                }
              }
              else {
                PART(local_4,0,2) = ppVar2->x;
                PART(local_4,2,2) = ppVar2->y;
              }
            }
            else {
              building_outside_point(building,(short *)&local_4);
            }
          }
          else {
            tribe->flags2 = tribe->flags2 | 0x80;
            command = 0x1c;
            local_4 = CONCAT22(PART(local_4,2,2),(game_state.tribes[player_tribe].shaman)->id);
          }
          if (!bVar3) goto LAB_0041cd97;
          fill_order(order_index,command,&local_4,0x40);
        }
      }
      if (bVar3) {
        person->flags2 = person->flags2 | 0x10;
        clear_person_orders(person);
        attach_person_order(person,order_index,'\0');
      }
    }
LAB_0041cd97:
    person = (T_person *)person->next_in_list;
  } while( true );
}
