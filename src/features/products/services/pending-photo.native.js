import { File, Paths } from "expo-file-system";
import { uploadProductImage } from "./product-photo";

function destination(business, id) {
    if (![business,id].every(value => /^[a-f0-9-]{36}$/i.test(value))) throw new Error("Imagen inválida.");
    return new File(Paths.document, "product-" + business + "-" + id + ".jpg");
}

export function pendingPhotoUri(business, id) {
    const file = destination(business,id);
    return file.exists ? file.uri : null;
}

export function removePhoto(business, id) {
    const photo = destination(business, id);
    if (photo.exists) photo.delete();
}

export async function preparePhoto(business, image) {
    const photo = destination(business, image.id);
    const source = new File(image.uri);
    if (!photo.exists || photo.size !== source.size) {
        if (photo.exists) photo.delete();
        source.copy(photo);
    }
    if (!photo.exists || !photo.size || photo.size !== source.size) throw new Error("No se pudo guardar la foto.");
    return business + "/products/" + image.id + ".jpg";
}

export async function sendPhotos(business, rows) {
    for (const row of rows) {
        if (!row.image_id) continue;
        const photo = destination(business,row.image_id);
        if (photo.exists) {
            await uploadProductImage(business, {id:row.image_id, extension:"jpg", uri:photo.uri});
        }
    }
}
