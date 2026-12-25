#include "../original.h"

// 004daa30
/* First person of a tribe who guards or patrols this cell */

T_person * find_guard_for_cell(T_object *object,char param_2)

{
  ushort uVar1;
  ushort uVar2;
  T_person *ppVar3;
  char cVar4;
  T_person *ppVar5;
  undefined2 unaff_retaddr;

  uVar1 = object->x;
  uVar2 = object->y;
  ppVar5 = (T_person *)0x0;
  ppVar3 = game_state.tribes[param_2].people;
  if (ppVar3 != (T_person *)0x0) {
    while (ppVar5 = ppVar3,
          cVar4 = person_guards_cell(ppVar5,CONCAT22(unaff_retaddr,
                                                     CONCAT11((char)(uVar2 >> 8),(char)(uVar1 >> 8))
                                                    ) & 0xfffffefe), cVar4 == '\0') {
      ppVar3 = (T_person *)ppVar5->next_in_list;
      if ((T_person *)ppVar5->next_in_list == (T_person *)0x0) {
        return (T_person *)0x0;
      }
    }
  }
  return ppVar5;
}
