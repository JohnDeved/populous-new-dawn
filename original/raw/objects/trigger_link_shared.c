#include "../original.h"

// 004fc290
/* Test whether another trigger also links an object */

char trigger_link_shared(T_object *param_1,ushort param_2)

{
  T_object *poVar1;
  char cVar2;
  int iVar3;
  ushort *puVar4;
  char cVar5;

  cVar5 = '\0';
  poVar1 = triggers;
  do {
    if (poVar1 == (T_object *)0x0) {
      if ((((cVar5 == '\0') && (poVar1 = object_by_id[param_2], poVar1 != (T_object *)0x0)) &&
          (poVar1->class == 6)) &&
         (((poVar1->model == 6 && (cVar2 = model_may_share_cell(6,6), cVar2 == '\0')) &&
          (iVar3 = same_model_in_cell(poVar1), iVar3 != 0)))) {
        cVar5 = '\x01';
      }
      return cVar5;
    }
    if (cVar5 != '\0') {
      return cVar5;
    }
    if (poVar1 != param_1) {
      iVar3 = 0;
      puVar4 = (ushort *)&poVar1->field_0x72;
      do {
        if (*puVar4 == param_2) {
          cVar5 = '\x01';
          break;
        }
        puVar4 = puVar4 + 1;
        iVar3 = iVar3 + 1;
      } while (iVar3 < 10);
    }
    poVar1 = poVar1->next_in_list;
  } while( true );
}
