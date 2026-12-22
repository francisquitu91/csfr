import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, Trash2, Plus, X, Upload, FileText, Download, Edit } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface UtilesEscolaresManagementProps {
  onBack: () => void;
}

interface DocumentoUtiles {
  id?: number;
  title: string;
  file_url: string;
  year: string;
  nivel: string;
  order_index?: number;
}

const UtilesEscolaresManagement: React.FC<UtilesEscolaresManagementProps> = ({ onBack }) => {
  const [documentos, setDocumentos] = useState<DocumentoUtiles[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [editingDoc, setEditingDoc] = useState<DocumentoUtiles | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);

  const niveles = ['Pre-Escolar', 'Básica', 'Media'];

  useEffect(() => {
    fetchDocumentos();
  }, []);

  const fetchDocumentos = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('utiles_escolares')
        .select('*')
        .order('order_index', { ascending: true });

      if (error) throw error;
      if (data) {
        const sortedDocuments = [...data].sort((a, b) =>
          (a.order_index || 0) - (b.order_index || 0) ||
          a.nivel.localeCompare(b.nivel) ||
          a.title.localeCompare(b.title) ||
          (a.id || 0) - (b.id || 0)
        );
        let previousPosition = 0;
        const repairedDocuments = sortedDocuments.map(doc => {
          const requestedPosition = doc.order_index || 0;
          const position = requestedPosition > previousPosition ? requestedPosition : previousPosition + 2;
          previousPosition = position;
          return { ...doc, order_index: position };
        });

        setDocumentos(repairedDocuments);
        await Promise.all(
          repairedDocuments
            .filter(doc => doc.order_index !== data.find(item => item.id === doc.id)?.order_index)
            .map(doc => supabase
              .from('utiles_escolares')
              .update({ order_index: doc.order_index })
              .eq('id', doc.id))
        );
      }
    } catch (error) {
      console.error('Error fetching documentos:', error);
      setMessage('Error al cargar documentos');
    } finally {
      setLoading(false);
    }
  };

  const uploadFile = async (file: File): Promise<string> => {
    const fileExt = file.name.split('.').pop();
    const fileName = `utiles-escolares/${Date.now()}_${Math.random().toString(36).substring(2)}.${fileExt}`;
    
    const { error: uploadError } = await supabase.storage
      .from('utiles-escolares-files')
      .upload(fileName, file);

    if (uploadError) throw uploadError;

    const { data: { publicUrl } } = supabase.storage
      .from('utiles-escolares-files')
      .getPublicUrl(fileName);

    return publicUrl;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.includes('pdf')) {
      setMessage('Solo se permiten archivos PDF');
      return;
    }

    setUploadingFile(true);
    try {
      const fileUrl = await uploadFile(file);
      if (editingDoc) {
        setEditingDoc({ ...editingDoc, file_url: fileUrl });
      }
      setMessage('Archivo subido exitosamente');
    } catch (error) {
      console.error('Error uploading file:', error);
      setMessage('Error al subir archivo');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleSaveDoc = async () => {
    if (!editingDoc) return;

    if (!editingDoc.title || !editingDoc.nivel || !editingDoc.file_url) {
      setMessage('Por favor completa todos los campos y sube un archivo');
      return;
    }

    const documentYear = editingDoc.year || new Date().getFullYear().toString();

    const usedPositions = new Set(documentos.filter(doc => doc.id !== editingDoc.id).map(doc => doc.order_index || 0));
    const currentDocument = documentos.find(doc => doc.id === editingDoc.id);
    let targetPosition = editingDoc.order_index ?? (currentDocument?.order_index || 0);
    if (!targetPosition) {
      targetPosition = 1;
      while (usedPositions.has(targetPosition)) targetPosition++;
    }

    setLoading(true);
    try {
      if (editingDoc.id) {
        const occupant = documentos.find(doc => doc.id !== editingDoc.id && doc.order_index === targetPosition);
        if (occupant) {
          await supabase
            .from('utiles_escolares')
            .update({ order_index: currentDocument?.order_index || targetPosition })
            .eq('id', occupant.id);
        }

        const { error } = await supabase
          .from('utiles_escolares')
          .update({
            title: editingDoc.title,
            year: documentYear,
            nivel: editingDoc.nivel,
            file_url: editingDoc.file_url,
            order_index: targetPosition
          })
          .eq('id', editingDoc.id);

        if (error) throw error;
        setMessage('Documento actualizado exitosamente');
      } else {
        while (usedPositions.has(targetPosition)) targetPosition++;
        const { error } = await supabase
          .from('utiles_escolares')
          .insert([{
            title: editingDoc.title,
            year: documentYear,
            nivel: editingDoc.nivel,
            file_url: editingDoc.file_url,
            order_index: targetPosition
          }]);

        if (error) throw error;
        setMessage('Documento creado exitosamente');
      }
      
      setEditingDoc(null);
      fetchDocumentos();
    } catch (error) {
      console.error('Error saving documento:', error);
      setMessage('Error al guardar documento');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteDoc = async (id: number) => {
    if (!confirm('¿Estás seguro de eliminar este documento?')) return;

    setLoading(true);
    try {
      const { error } = await supabase
        .from('utiles_escolares')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setMessage('Documento eliminado');
      fetchDocumentos();
    } catch (error) {
      console.error('Error deleting documento:', error);
      setMessage('Error al eliminar documento');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <button
          onClick={onBack}
          className="flex items-center text-blue-600 hover:text-blue-700 transition-all duration-300 mb-8 group"
        >
          <ArrowLeft className="w-5 h-5 mr-2 group-hover:-translate-x-1 transition-transform" />
          Volver al panel de administración
        </button>

        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Gestión de Útiles Escolares</h1>
          <p className="text-gray-600">Administra las listas de útiles por nivel educativo</p>
        </div>

        {message && (
          <div className="mb-6 p-4 bg-blue-100 border border-blue-400 text-blue-700 rounded-lg flex items-center justify-between">
            <span>{message}</span>
            <button onClick={() => setMessage('')}>
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-2xl font-bold">Listas de Útiles Escolares</h2>
            <button
              onClick={() => setEditingDoc({
                title: '',
                file_url: '',
                year: new Date().getFullYear().toString(),
                nivel: 'Básica',
                order_index: documentos.length + 1
              })}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-2"
            >
              <Plus className="w-5 h-5" />
              <span>Nueva Lista de Útiles</span>
            </button>
          </div>

          {/* Formulario de Edición */}
          {editingDoc && (
            <div className="mb-6 p-6 bg-blue-50 rounded-lg border-2 border-blue-500">
              <h3 className="text-lg font-semibold mb-4">
                {editingDoc.id ? 'Editar Lista de Útiles' : 'Nueva Lista de Útiles'}
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Título del Documento
                  </label>
                  <input
                    type="text"
                    value={editingDoc.title}
                    onChange={(e) => setEditingDoc({ ...editingDoc, title: e.target.value })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="Ej: Lista de Útiles 1° Básico"
                  />
                </div>

                <div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Nivel Educativo
                    </label>
                    <select
                      value={editingDoc.nivel}
                      onChange={(e) => setEditingDoc({ ...editingDoc, nivel: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    >
                      {niveles.map((nivel) => (
                        <option key={nivel} value={nivel}>
                          {nivel}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Número de Orden (para organizar la lista)
                  </label>
                  <input
                    type="number"
                    value={editingDoc.order_index ?? ''}
                    onChange={(e) => setEditingDoc({ ...editingDoc, order_index: e.target.value ? parseInt(e.target.value) : undefined })}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="Ej: 2"
                    min="1"
                  />
                  <p className="text-xs text-gray-500 mt-1">Cada documento debe tener una posición única.</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Archivo PDF
                  </label>
                  <div className="flex items-center space-x-4">
                    <label className="flex-1 cursor-pointer">
                      <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 hover:border-blue-500 transition-colors">
                        <div className="flex items-center justify-center space-x-2 text-gray-600">
                          <Upload className="w-5 h-5" />
                          <span>{uploadingFile ? 'Subiendo...' : 'Haz clic para subir PDF'}</span>
                        </div>
                      </div>
                      <input
                        type="file"
                        accept=".pdf"
                        onChange={handleFileUpload}
                        className="hidden"
                        disabled={uploadingFile}
                      />
                    </label>
                  </div>
                  {editingDoc.file_url && (
                    <div className="mt-2 flex items-center space-x-2 text-sm text-green-600">
                      <FileText className="w-4 h-4" />
                      <span>Archivo cargado correctamente</span>
                      <a
                        href={editingDoc.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 hover:text-blue-700 underline"
                      >
                        Ver archivo
                      </a>
                    </div>
                  )}
                </div>

                <div className="flex space-x-3">
                  <button
                    onClick={handleSaveDoc}
                    disabled={loading || uploadingFile}
                    className="flex-1 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center justify-center space-x-2"
                  >
                    <Save className="w-5 h-5" />
                    <span>{loading ? 'Guardando...' : 'Guardar Documento'}</span>
                  </button>
                  <button
                    onClick={() => setEditingDoc(null)}
                    className="px-6 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Lista de Documentos */}
          <div className="space-y-4">
            {documentos.length > 0 ? (
              documentos.map((doc) => (
                <div
                  key={doc.id}
                  className="p-4 border border-gray-200 rounded-lg hover:shadow-md transition-shadow"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-2">
                        <div className="bg-blue-600 text-white rounded px-2 py-1 text-sm font-bold min-w-[2rem] text-center">
                          {doc.order_index || 0}
                        </div>
                        <FileText className="w-5 h-5 text-blue-600" />
                        <h3 className="font-semibold text-lg text-gray-900">{doc.title}</h3>
                        <span className="bg-blue-100 text-blue-800 px-2 py-1 rounded text-sm font-medium">
                          {doc.nivel}
                        </span>
                      </div>
                      <a
                        href={doc.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-blue-600 hover:text-blue-700 flex items-center space-x-1"
                      >
                        <Download className="w-4 h-4" />
                        <span>Ver/Descargar PDF</span>
                      </a>
                    </div>
                    <div className="flex space-x-2 ml-4">
                      <button
                        onClick={() => setEditingDoc(doc)}
                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Editar"
                      >
                        <Edit className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => doc.id && handleDeleteDoc(doc.id)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                        title="Eliminar"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-12 text-gray-500">
                <FileText className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                <p>No hay listas de útiles registradas</p>
                <p className="text-sm mt-2">Haz clic en "Nueva Lista de Útiles" para agregar una</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default UtilesEscolaresManagement;
