import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import prisma from '@/lib/prisma';

export const dynamic = 'force-dynamic';

interface ImagenCierre {
    url: string;
    publicId: string;
    [key: string]: string;
}

// PATCH - Cerrar una tarjeta stop
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const session = await getSession();

    if (!session) {
        return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
    }

    try {
        const { id } = await params;
        const tarjetaId = parseInt(id);
        const body = await request.json();
        const { comentarioCierre, imagenCierre, imagenesCierre } = body;

        let imagenesCierreValidadas: ImagenCierre[] | null = null;
        if (imagenesCierre !== undefined && imagenesCierre !== null) {
            if (!Array.isArray(imagenesCierre)) {
                return NextResponse.json({ error: 'Formato de imágenes inválido' }, { status: 400 });
            }
            const esValido = imagenesCierre.every(
                (img: ImagenCierre) => img && typeof img.url === 'string' && img.url.length > 0 && typeof img.publicId === 'string'
            );
            if (!esValido) {
                return NextResponse.json({ error: 'Formato de imágenes inválido' }, { status: 400 });
            }
            if (imagenesCierre.length > 6) {
                return NextResponse.json({ error: 'Máximo 6 imágenes de cierre' }, { status: 400 });
            }
            imagenesCierreValidadas = imagenesCierre;
        }

        // Verificar que la tarjeta existe y el usuario es el responsable
        const tarjeta = await prisma.tarjetaStop.findUnique({
            where: { id: tarjetaId },
        });

        if (!tarjeta) {
            return NextResponse.json({ error: 'Tarjeta no encontrada' }, { status: 404 });
        }

        if (tarjeta.responsableCierreId !== session.id) {
            return NextResponse.json(
                { error: 'No eres el responsable de esta tarjeta' },
                { status: 403 }
            );
        }

        // Actualizar la tarjeta
        const tarjetaActualizada = await prisma.tarjetaStop.update({
            where: { id: tarjetaId },
            data: {
                estado: 'CERRADO',
                fechaCierre: new Date(),
                comentarioCierre,
                imagenCierre: imagenesCierreValidadas?.[0]?.url || imagenCierre || null,
                imagenesCierre: imagenesCierreValidadas || undefined,
            },
            include: {
                creadoPor: {
                    select: {
                        id: true,
                        name: true,
                        username: true,
                        rol: true,
                    },
                },
                responsableCierre: {
                    select: {
                        id: true,
                        name: true,
                        username: true,
                        rol: true,
                    },
                },
            },
        });

        return NextResponse.json(tarjetaActualizada);
    } catch (error) {
        console.error('Error al cerrar tarjeta:', error);
        return NextResponse.json({ error: 'Error al cerrar tarjeta' }, { status: 500 });
    }
}
