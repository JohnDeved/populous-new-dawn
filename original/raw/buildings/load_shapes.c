#include "../original.h"

// 0040c880
/* Load the building shape table from objects/shapes.dat and turn its mask offsets into pointers */

undefined4 load_shapes(void)

{
  T_shape_entry *psVar1;
  uint uVar2;
  char cVar3;
  uint uVar4;
  int iVar5;
  int iVar6;

  cVar3 = read_obj_hdr(s_objects_shapes_ver_005998b0,2);
  if (cVar3 != '\0') {
    uVar4 = load_resource_list(&objects_shapes_dat_sprite);
    uVar2 = shapes_offset;
    psVar1 = shapes;
    if ((char)uVar4 != '\0') {
      iVar6 = 0;
      if (0 < (int)shapes_offset) {
        iVar5 = 0;
        do {
          iVar6 = iVar6 + 1;
          *(byte **)(shapes->fire_points + iVar5 + 0x12) =
               psVar1[uVar2].sockets + *(int *)(shapes->fire_points + iVar5 + 0x12) + -8;
          iVar5 = iVar5 + 0x30;
        } while (iVar6 < (int)shapes_offset);
      }
    }
  }
  return 1;
}
