import * as ImagePicker from "expo-image-picker";
import {
  CapturedPhotoAsset,
  ICameraPickerGateway,
} from "../../domain/repositories/IDeviceGateways";

export class ExpoCameraPickerGateway implements ICameraPickerGateway {
  async takePhotoWithCamera(): Promise<CapturedPhotoAsset | null> {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      throw new Error(
        "Permissão de câmera negada. Libere o acesso à câmera nas Configurações do celular."
      );
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.82,
      allowsEditing: false,
    });

    if (result.canceled || !result.assets?.[0]) {
      return null;
    }

    const asset = result.assets[0];
    return {
      uri: asset.uri,
      width: asset.width,
      height: asset.height,
    };
  }

  async pickPhotosFromGallery(): Promise<CapturedPhotoAsset[]> {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      throw new Error(
        "Permissão da galeria negada. Libere o acesso às fotos nas Configurações do celular."
      );
    }

    // agent-mobile.md 6.A.1: allowsEditing não deve ser combinado com allowsMultipleSelection
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: 12,
      quality: 0.82,
    });

    if (result.canceled || !result.assets?.length) {
      return [];
    }

    return result.assets.map((asset) => ({
      uri: asset.uri,
      width: asset.width,
      height: asset.height,
    }));
  }
}
