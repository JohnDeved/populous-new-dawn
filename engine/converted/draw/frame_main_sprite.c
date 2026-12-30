#include "../original.h"

// 0045ef70
/* Return the first sprite element of an animation frame that is always drawn */

int frame_main_sprite(int vfra_index)

{
  int iVar1;
  T_vele_struct *pvVar2;

  iVar1 = 0;
  pvVar2 = vele_0_mem + vfra_related_2[vfra_index].first_element;
  if (vele_0_mem < pvVar2) {
    while ((pvVar2->flags & 0xfff0) != 0) {
      pvVar2 = vele_0_mem + pvVar2->next;
      if (pvVar2 <= vele_0_mem) {
        return iVar1;
      }
    }
    iVar1 = pvVar2->sprite + hspr_0_addr;
  }
  return iVar1;
}
